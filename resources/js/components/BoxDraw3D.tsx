import React, { useEffect, useRef, useState } from 'react';
import type { Prize, StageState } from '../types/index.ts';

const SCENE_STYLE = { BLUE: 'blue', RED_GOLD: 'redgold', BLACK_GOLD: 'premium', KRAFT: 'kraft' } as const;

interface BoxDraw3DProps {
  phase: StageState['phase'];
  /** Id of the pre-drawn (CSPRNG) result; null = nothing to play */
  resultId: string | null;
  winner: { badge: string; name: string; dept: string } | null;
  prizeName: string;
  /** Printed on the box tape (prize title) */
  label: string;
  slotNumber: number;
  boxStyle?: Prize['boxStyle'];
  muted?: boolean;
  /** 0..1 */
  volume?: number;
  /** Keep the winner card on screen after landing (last winner of the prize) */
  holdCard?: boolean;
  /** Small preview: render cheaper (no shadows, 1x pixels) */
  lowPower?: boolean;
  onLanded?: () => void;
}

export const CARD_SHOW_MS = 7000;

type BoxScene = Awaited<ReturnType<typeof import('../box3d/scene.js').createBoxScene>>;

// three.js mystery-box reveal. Plays the whole story once per drawn result, then calls onLanded.
export const BoxDraw3D: React.FC<BoxDraw3DProps> = ({
  phase,
  resultId,
  winner,
  prizeName,
  label,
  slotNumber,
  boxStyle,
  muted = false,
  volume = 1,
  holdCard = false,
  lowPower = false,
  onLanded,
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<BoxScene | null>(null);
  const playedRef = useRef<string | null>(null);
  const landedRef = useRef(onLanded);
  landedRef.current = onLanded;
  const hideTimerRef = useRef(0);
  const style = SCENE_STYLE[boxStyle ?? 'BLUE'];
  const holdRef = useRef(holdCard);
  holdRef.current = holdCard;
  const [ready, setReady] = useState(false);
  const [count, setCount] = useState('');

  useEffect(() => {
    let cancelled = false;
    let scene: BoxScene | null = null;
    (async () => {
      // Canvas textures draw text, so wait for the web font (falls back after 2 s)
      await Promise.race([
        document.fonts.load('800 40px "Plus Jakarta Sans"').catch(() => {}),
        new Promise((r) => window.setTimeout(r, 2000)),
      ]);
      if (cancelled || !hostRef.current) return;
      const { createBoxScene } = await import('../box3d/scene.js');
      if (cancelled || !hostRef.current) return;
      scene = createBoxScene(hostRef.current, {
        lowPower,
        onCount: setCount,
        onLanded: () => {
          landedRef.current?.();
          // Show the winner card for 7 s, then put the box back (ready for the next draw)
          window.clearTimeout(hideTimerRef.current);
          hideTimerRef.current = window.setTimeout(() => {
            if (!holdRef.current) sceneRef.current?.reset();
          }, CARD_SHOW_MS);
        },
      });
      sceneRef.current = scene;
      setReady(true);
    })();
    return () => {
      cancelled = true;
      window.clearTimeout(hideTimerRef.current);
      sceneRef.current = null;
      scene?.dispose();
      setReady(false);
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.setMuted(muted);
    sceneRef.current?.setVolume(volume);
  }, [muted, volume, ready]);

  // Idle box already shows this prize's style and title
  useEffect(() => {
    sceneRef.current?.setStyle(style);
    sceneRef.current?.setLabel(label);
  }, [style, label, ready]);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const active = phase !== 'IDLE' && resultId && winner;
    if (!active) {
      if (playedRef.current !== null) {
        playedRef.current = null;
        scene.reset();
      }
      return;
    }
    if (playedRef.current === resultId) return;
    playedRef.current = resultId;
    window.clearTimeout(hideTimerRef.current);
    scene.setLabel(label);
    scene.setStyle(style);
    scene.play({ name: winner.name, badge: winner.badge, dept: winner.dept, prize: prizeName, slot: slotNumber });
  }, [phase, resultId, winner, prizeName, label, slotNumber, style, ready]);

  return (
    <div className="absolute inset-0 overflow-hidden" style={{ containerType: 'size' }}>
      <div ref={hostRef} className="absolute inset-0" />
      {count && (
        <div
          key={`glow-${count}`}
          className="animate-pim-pop pointer-events-none absolute inset-0"
          style={{
            // warm flash behind each number; stronger on 2 and 1
            background: `radial-gradient(circle at 50% 52%, rgba(255,196,64,${count === '1' ? 0.3 : count === '2' ? 0.22 : 0.16}) 0%, rgba(255,160,30,0.08) 20%, transparent 40%)`,
          }}
        />
      )}
      {count && (
        <div
          key={count}
          className="animate-pim-pop pointer-events-none absolute inset-0 flex items-center justify-center font-extrabold text-[#FFDA55]"
          style={{ fontSize: '30cqh', textShadow: '0 0 40px rgba(255,218,85,0.67), 0 0 120px rgba(255,218,85,0.4)' }}
        >
          {count}
        </div>
      )}
    </div>
  );
};
