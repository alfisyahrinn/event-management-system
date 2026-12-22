import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
// Durable store in the project folder (the OS temp dir can be wiped by Windows cleanup).
const DATA_DIR = process.env.PIM_DATA_DIR || path.join(process.cwd(), 'data');
const SNAPSHOT_FILE = path.join(DATA_DIR, 'pim_event_state.json');
const LEGACY_SNAPSHOT_FILE = path.join(os.tmpdir(), 'pim_event_sync_state_v2.json');
fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(SNAPSHOT_FILE) && fs.existsSync(LEGACY_SNAPSHOT_FILE)) {
  fs.copyFileSync(LEGACY_SNAPSHOT_FILE, SNAPSHOT_FILE);
}

interface StageClient {
  tabId: string;
  eventId: string;
  label: string;
  lastSeen: number;
}

interface StoredState {
  state: Record<string, unknown>;
  senderId: string;
  updatedAtMs: number;
  sequence: number;
  lastCommandId: string;
}

let currentRecord: StoredState | null = null;
const stageHeartbeats = new Map<string, StageClient>();
const sseClients = new Set<express.Response>();

// Load saved data on startup; fall back to the .bak copy if the main file is unreadable
for (const file of [SNAPSHOT_FILE, `${SNAPSHOT_FILE}.bak`]) {
  try {
    if (!fs.existsSync(file)) continue;
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as StoredState;
    if (parsed && parsed.state && Array.isArray((parsed.state as { events?: unknown[] }).events)) {
      currentRecord = parsed;
      break;
    }
  } catch (err) {
    console.error(`[PIM] Gagal membaca ${file}:`, err);
  }
}

let saveTimer: NodeJS.Timeout | null = null;
function scheduleSnapshotSave() {
  if (!currentRecord) return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      if (currentRecord) {
        // Write-then-rename so a crash mid-write never leaves a corrupt file; keep previous copy as .bak
        const tmp = `${SNAPSHOT_FILE}.tmp`;
        fs.writeFileSync(tmp, JSON.stringify(currentRecord), 'utf8');
        if (fs.existsSync(SNAPSHOT_FILE)) fs.copyFileSync(SNAPSHOT_FILE, `${SNAPSHOT_FILE}.bak`);
        fs.renameSync(tmp, SNAPSHOT_FILE);
      }
    } catch (err) {
      console.error('[PIM] Gagal menyimpan data:', err);
    }
  }, 500);
}

function getActiveStages(): StageClient[] {
  const cutoff = Date.now() - 12000;
  const active: StageClient[] = [];
  for (const [id, info] of stageHeartbeats.entries()) {
    if (info.lastSeen >= cutoff) {
      active.push(info);
    } else {
      stageHeartbeats.delete(id);
    }
  }
  return active;
}

function broadcastEvent(event: string, data: unknown) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch {
      sseClients.delete(res);
    }
  }
}

function extractMeta(stateObj: Record<string, unknown>) {
  const lastSyncedAt = typeof stateObj.lastSyncedAt === 'string' ? stateObj.lastSyncedAt : '';
  const updatedAtMs = Date.parse(lastSyncedAt) || 0;
  const stageState = (stateObj.stageState ?? {}) as Record<string, unknown>;
  const sequence = typeof stageState.sequence === 'number' ? stageState.sequence : 0;
  const lastCommandId = typeof stageState.lastCommandId === 'string' ? stageState.lastCommandId : '';
  return { updatedAtMs, sequence, lastCommandId };
}

function isNewerOrEqualChange(
  incoming: { updatedAtMs: number; sequence: number; lastCommandId: string },
  existing: StoredState | null,
): boolean {
  if (!existing) return true;
  if (incoming.updatedAtMs !== existing.updatedAtMs) {
    return incoming.updatedAtMs > existing.updatedAtMs;
  }
  if (incoming.sequence !== existing.sequence) {
    return incoming.sequence > existing.sequence;
  }
  return incoming.lastCommandId !== existing.lastCommandId;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // Health & current synced state
  app.get('/api/sync/state', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      state: currentRecord?.state ?? null,
      senderId: currentRecord?.senderId ?? null,
      stages: getActiveStages(),
    });
  });

  // Push updated state from any client and relay immediately via SSE
  app.post('/api/sync/state', (req, res) => {
    const body = req.body as { senderId?: unknown; state?: unknown } | undefined;
    const incomingState = body?.state;
    const senderId = typeof body?.senderId === 'string' ? body.senderId : 'unknown';

    if (
      !incomingState ||
      typeof incomingState !== 'object' ||
      !Array.isArray((incomingState as { events?: unknown }).events) ||
      (incomingState as { events: unknown[] }).events.length === 0
    ) {
      res.status(400).json({ ok: false, error: 'Invalid state payload' });
      return;
    }

    const stateObj = incomingState as Record<string, unknown>;
    const meta = extractMeta(stateObj);

    if (!isNewerOrEqualChange(meta, currentRecord)) {
      res.json({ ok: true, accepted: false, state: currentRecord?.state ?? null });
      return;
    }

    currentRecord = {
      state: stateObj,
      senderId,
      updatedAtMs: meta.updatedAtMs,
      sequence: meta.sequence,
      lastCommandId: meta.lastCommandId,
    };

    scheduleSnapshotSave();
    broadcastEvent('state', { senderId, state: stateObj });
    res.json({ ok: true, accepted: true });
  });

  // Heartbeat from standalone Live Stage screens
  app.post('/api/sync/heartbeat', (req, res) => {
    const body = req.body as { tabId?: unknown; eventId?: unknown; label?: unknown } | undefined;
    const tabId = typeof body?.tabId === 'string' ? body.tabId.trim() : '';
    if (!tabId) {
      res.status(400).json({ ok: false, error: 'Missing tabId' });
      return;
    }
    const client: StageClient = {
      tabId,
      eventId: typeof body?.eventId === 'string' ? body.eventId : '',
      label: typeof body?.label === 'string' ? body.label : 'LED Panggung Utama',
      lastSeen: Date.now(),
    };
    stageHeartbeats.set(tabId, client);
    const stages = getActiveStages();
    broadcastEvent('stages', { stages });
    res.json({ ok: true, stages });
  });

  // Server-Sent Events stream for instant cross-tab / cross-iframe / cross-device sync
  app.get('/api/sync/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    sseClients.add(res);

    // Send current state and connected stages immediately upon connection
    res.write(
      `event: hello\ndata: ${JSON.stringify({
        state: currentRecord?.state ?? null,
        senderId: currentRecord?.senderId ?? null,
        stages: getActiveStages(),
      })}\n\n`,
    );

    const keepalive = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(keepalive);
        sseClients.delete(res);
      }
    }, 15000);

    req.on('close', () => {
      clearInterval(keepalive);
      sseClients.delete(res);
    });
  });

  // Prune stale stage heartbeats periodically and notify listeners
  setInterval(() => {
    const before = stageHeartbeats.size;
    const stages = getActiveStages();
    if (stages.length !== before) {
      broadcastEvent('stages', { stages });
    }
  }, 5000);

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PIM Event server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
