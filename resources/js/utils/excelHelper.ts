import * as XLSX from 'xlsx';
import type { ActivityLog, DrawResult, Participant, ParticipantCategory, Prize } from '../types/index.ts';

export interface ParsedImportRow {
  rowNumber: number;
  no: number;
  name: string;
  badge: string;
  unitKerja: string;
  cardNumber: string;
  category: string;
  errors: string[];
  status: 'VALID_NEW' | 'DUPLICATE_EXISTING' | 'INVALID';
}

export function cleanTextCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/\s+/g, ' ').trim();
}

export function parseParticipantSpreadsheet(
  buffer: ArrayBuffer,
): { headers: string[]; rows: Record<string, string>[] } {
  const wb = XLSX.read(buffer, { type: 'array', raw: false });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) {
    return { headers: [], rows: [] };
  }
  const ws = wb.Sheets[sheetName];
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {
    defval: '',
    raw: false,
  });
  const headers =
    raw.length > 0
      ? Object.keys(raw[0]).map((h) => h.trim())
      : [];
  const rows = raw.map((row) => {
    const out: Record<string, string> = {};
    Object.keys(row).forEach((k) => {
      out[k.trim()] = cleanTextCell(row[k]);
    });
    return out;
  });
  return { headers, rows };
}

export function guessColumnMapping(headers: string[]) {
  const find = (patterns: string[]) =>
    headers.find((h) => patterns.some((p) => h.toLowerCase().includes(p))) || '';
  return {
    no: find(['no', 'urut']),
    name: find(['nama', 'name', 'peserta', 'karyawan']),
    badge: find(['badge', 'nik', 'npk', 'id']),
    unitKerja: find(['unit', 'departemen', 'divisi', 'bagian']),
    cardNumber: find(['card', 'rfid', 'kartu']),
    category: find(['kategori', 'category', 'jenis', 'tipe']),
  };
}

export function validateImportRows(
  rows: Record<string, string>[],
  mapping: {
    no: string;
    name: string;
    badge: string;
    unitKerja: string;
    cardNumber: string;
    category: string;
  },
  existingParticipants: Participant[],
): ParsedImportRow[] {
  const existingBadgeSet = new Set(existingParticipants.map((p) => p.badge));
  const existingCardSet = new Set(
    existingParticipants.filter((p) => p.cardNumber).map((p) => p.cardNumber),
  );
  const seenBadges = new Set<string>();
  const seenCards = new Set<string>();

  return rows.map((row, idx) => {
    const rowNumber = idx + 2; // 1-indexed + header
    const noVal = Number(row[mapping.no]) || idx + 1;
    const name = cleanTextCell(row[mapping.name]);
    const badge = cleanTextCell(row[mapping.badge]);
    const unitKerja = cleanTextCell(row[mapping.unitKerja]);
    const cardNumber = cleanTextCell(row[mapping.cardNumber]);
    const rawCat = cleanTextCell(row[mapping.category]).toUpperCase();
    const errors: string[] = [];

    if (!name) errors.push('Nama wajib diisi');
    if (!badge) errors.push('Badge wajib diisi');
    if (!unitKerja) errors.push('Unit Kerja wajib diisi');
    if (rawCat !== 'TKO' && rawCat !== 'TKNO') {
      errors.push('Kategori harus TKO atau TKNO');
    }

    if (badge && seenBadges.has(badge)) {
      errors.push(`Badge duplikat di file (${badge})`);
    }
    if (cardNumber && seenCards.has(cardNumber)) {
      errors.push(`Card Number duplikat di file (${cardNumber})`);
    }

    if (badge) seenBadges.add(badge);
    if (cardNumber) seenCards.add(cardNumber);

    const existsByBadge = badge ? existingBadgeSet.has(badge) : false;
    const existsByCard = cardNumber ? existingCardSet.has(cardNumber) : false;

    if (errors.length > 0) {
      return {
        rowNumber,
        no: noVal,
        name,
        badge,
        unitKerja,
        cardNumber,
        category: rawCat,
        errors,
        status: 'INVALID',
      };
    }

    if (existsByBadge || existsByCard) {
      if (existsByCard && !existsByBadge) {
        return {
          rowNumber,
          no: noVal,
          name,
          badge,
          unitKerja,
          cardNumber,
          category: rawCat as ParticipantCategory,
          errors: [`Card Number sudah terdaftar pada peserta lain (${cardNumber})`],
          status: 'INVALID',
        };
      }
      return {
        rowNumber,
        no: noVal,
        name,
        badge,
        unitKerja,
        cardNumber,
        category: rawCat as ParticipantCategory,
        errors: [] as string[],
        status: 'DUPLICATE_EXISTING',
      };
    }

    return {
      rowNumber,
      no: noVal,
      name,
      badge,
      unitKerja,
      cardNumber,
      category: rawCat as ParticipantCategory,
      errors: [] as string[],
      status: 'VALID_NEW',
    };
  });
}

function forceTextColumns(ws: XLSX.WorkSheet, colLetters: string[], rowCount: number) {
  for (let r = 2; r <= rowCount + 1; r++) {
    colLetters.forEach((col) => {
      const addr = `${col}${r}`;
      if (ws[addr]) {
        ws[addr].t = 's';
        ws[addr].z = '@';
      }
    });
  }
}

export function downloadParticipantTemplate() {
  const sample = [
    {
      No: 1,
      Nama: 'Ahmad Fauzi',
      Badge: '001234',
      'Unit Kerja': 'Produksi',
      'Card Number': '0009876543',
      Kategori: 'TKO',
    },
    {
      No: 2,
      Nama: 'Budi Santoso',
      Badge: '001235',
      'Unit Kerja': 'Teknik & Pemeliharaan',
      'Card Number': '0009876544',
      Kategori: 'TKNO',
    },
    {
      No: 3,
      Nama: 'Siti Aisyah',
      Badge: '001236',
      'Unit Kerja': 'Keuangan & Akuntansi',
      'Card Number': '0009876545',
      Kategori: 'TKO',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(sample);
  ws['!cols'] = [{ wch: 6 }, { wch: 24 }, { wch: 14 }, { wch: 26 }, { wch: 18 }, { wch: 12 }];
  forceTextColumns(ws, ['C', 'E'], sample.length);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template Peserta');
  XLSX.writeFile(wb, 'Template_Peserta_PIM.xlsx');
}

export function downloadImportErrorReport(rows: ParsedImportRow[]) {
  const invalid = rows.filter((r) => r.status === 'INVALID');
  const data = invalid.map((r) => ({
    'Nomor Baris': r.rowNumber,
    Nama: r.name,
    Badge: r.badge,
    'Unit Kerja': r.unitKerja,
    'Card Number': r.cardNumber,
    Kategori: r.category,
    'Penyebab Kesalahan': r.errors.join('; '),
  }));
  const ws = XLSX.utils.json_to_sheet(data);
  ws['!cols'] = [{ wch: 12 }, { wch: 22 }, { wch: 14 }, { wch: 22 }, { wch: 18 }, { wch: 10 }, { wch: 46 }];
  forceTextColumns(ws, ['C', 'E'], data.length);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Laporan Kesalahan');
  XLSX.writeFile(wb, 'Laporan_Kesalahan_Import_PIM.xlsx');
}

export function exportParticipantsExcel(
  participants: Participant[],
  winnersMap: Map<string, DrawResult>,
  includeCardNumber: boolean,
  fileName = 'Data_Peserta_PIM.xlsx',
) {
  const data = participants.map((p, idx) => {
    const win = winnersMap.get(p.id);
    const base: Record<string, string | number> = {
      No: idx + 1,
      Nama: p.name,
      Badge: p.badge,
      'Unit Kerja': p.unitKerja,
    };
    if (includeCardNumber) {
      base['Card Number'] = p.cardNumber;
    }
    base.Kategori = p.category;
    base.Status = p.active ? 'Aktif' : 'Nonaktif';
    base.Kehadiran = p.attended ? 'Hadir' : 'Belum Hadir';
    base['Status Undian'] = win ? `${win.status} (${win.prizeTierName} - ${win.prizeProductName})` : 'Eligible';
    return base;
  });
  const ws = XLSX.utils.json_to_sheet(data);
  forceTextColumns(ws, includeCardNumber ? ['C', 'E'] : ['C'], data.length);
  ws['!cols'] = includeCardNumber
    ? [{ wch: 6 }, { wch: 26 }, { wch: 14 }, { wch: 26 }, { wch: 18 }, { wch: 10 }, { wch: 12 }, { wch: 14 }, { wch: 30 }]
    : [{ wch: 6 }, { wch: 26 }, { wch: 14 }, { wch: 26 }, { wch: 10 }, { wch: 12 }, { wch: 14 }, { wch: 30 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Peserta');
  XLSX.writeFile(wb, fileName);
}

export function exportWinnersExcel(
  results: DrawResult[],
  eventName: string,
  fileName = 'Daftar_Pemenang_PIM.xlsx',
) {
  const data = results.map((r, i) => ({
    No: i + 1,
    'Urutan Undian': r.drawOrder,
    'Tingkatan Hadiah': r.prizeTierName,
    'Nama Hadiah': r.prizeProductName,
    'Nama Pemenang': r.participantName,
    Badge: r.participantBadge,
    'Unit Kerja': r.participantUnit,
    Kategori: r.participantCategory,
    'Waktu WIB': new Date(r.drawnAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }),
    Operator: r.drawnBy,
    'Status Kemenangan': r.status,
    'Status Pengambilan': r.claimStatus,
    Catatan: r.cancelReason || r.claimNote || '',
  }));
  const ws = XLSX.utils.json_to_sheet(data);
  forceTextColumns(ws, ['F'], data.length);
  ws['!cols'] = [
    { wch: 6 }, { wch: 14 }, { wch: 18 }, { wch: 22 }, { wch: 26 },
    { wch: 12 }, { wch: 24 }, { wch: 10 }, { wch: 20 }, { wch: 18 },
    { wch: 20 }, { wch: 18 }, { wch: 28 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Pemenang');
  const meta = XLSX.utils.aoa_to_sheet([
    ['PT PUPUK ISKANDAR MUDA'],
    ['Laporan Pemenang Lucky Draw'],
    ['Acara', eventName],
    ['Diekspor Pada', new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })],
  ]);
  XLSX.utils.book_append_sheet(wb, meta, 'Informasi');
  XLSX.writeFile(wb, fileName);
}

function escapeHtml(raw: string | number | null | undefined): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sanitizeFileSegment(raw: string): string {
  return raw
    .replace(/[^a-zA-Z0-9\s-_]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 48) || 'Kategori';
}

function buildCategoryLetterheadSection(params: {
  prize: Prize;
  winners: DrawResult[];
  eventName: string;
  eventYear: number;
  dateLabel: string;
  pageBreakAfter: boolean;
}): string {
  const { prize, winners, eventName, eventYear, dateLabel, pageBreakAfter } = params;
  const rowsHtml = winners
    .map((r, idx) => {
      const timeStr = new Date(r.drawnAt).toLocaleTimeString('id-ID', {
        timeZone: 'Asia/Jakarta',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      const statusText =
        r.status === 'CONFIRMED'
          ? 'Terkonfirmasi'
          : r.status === 'PENDING'
          ? 'Menunggu Konfirmasi'
          : r.status === 'DISQUALIFIED'
          ? 'Gugur'
          : 'Batal';
      return `
        <tr>
          <td style="border:1px solid #334155;padding:7px 6px;text-align:center;vertical-align:middle;font-size:10pt;">${idx + 1}</td>
          <td style="border:1px solid #334155;padding:7px 8px;text-align:center;vertical-align:middle;font-size:10pt;font-weight:bold;mso-number-format:'\\@';">${escapeHtml(r.participantBadge)}</td>
          <td style="border:1px solid #334155;padding:7px 10px;text-align:left;vertical-align:middle;font-size:10pt;font-weight:bold;">${escapeHtml(r.participantName)}</td>
          <td style="border:1px solid #334155;padding:7px 8px;text-align:left;vertical-align:middle;font-size:9.5pt;">${escapeHtml(r.participantUnit)}</td>
          <td style="border:1px solid #334155;padding:7px 6px;text-align:center;vertical-align:middle;font-size:9.5pt;">${escapeHtml(r.participantCategory)}</td>
          <td style="border:1px solid #334155;padding:7px 6px;text-align:center;vertical-align:middle;font-size:9.5pt;">${escapeHtml(timeStr)} WIB</td>
          <td style="border:1px solid #334155;padding:7px 6px;text-align:center;vertical-align:middle;font-size:9.5pt;">${escapeHtml(statusText)}</td>
          <td style="border:1px solid #334155;padding:7px 8px;height:38px;vertical-align:bottom;font-size:8.5pt;color:#64748B;">${idx + 1}. ........................</td>
        </tr>`;
    })
    .join('');

  const emptyRow = `
    <tr>
      <td colspan="8" style="border:1px solid #334155;padding:18px;text-align:center;font-style:italic;color:#64748B;">
        Belum ada pemenang tercatat pada kategori hadiah ini.
      </td>
    </tr>`;

  return `
    <div style="${pageBreakAfter ? 'page-break-after:always;' : ''}margin-bottom:24px;">
      <table style="width:100%;border-collapse:collapse;font-family:Calibri,Arial,sans-serif;">
        <!-- KOP SURAT RESMI -->
        <tr>
          <td colspan="8" style="background:#004B87;height:5px;padding:0;"></td>
        </tr>
        <tr>
          <td colspan="8" style="padding:10px 6px 2px 6px;text-align:center;font-size:15pt;font-weight:bold;color:#004B87;letter-spacing:1px;">
            PT PUPUK ISKANDAR MUDA
          </td>
        </tr>
        <tr>
          <td colspan="8" style="padding:0 6px 2px 6px;text-align:center;font-size:10.5pt;font-weight:bold;color:#102A43;">
            PANITIA PELAKSANA ${escapeHtml(eventName.toUpperCase())}
          </td>
        </tr>
        <tr>
          <td colspan="8" style="padding:0 6px 8px 6px;text-align:center;font-size:9pt;color:#475569;border-bottom:3px double #004B87;">
            Jl. Medan - Banda Aceh, Krueng Geukueh, Dewantara, Aceh Utara 24354 • Tahun ${escapeHtml(eventYear)}
          </td>
        </tr>

        <!-- JUDUL DOKUMEN -->
        <tr>
          <td colspan="8" style="padding:14px 4px 2px 4px;text-align:center;font-size:12pt;font-weight:bold;color:#102A43;text-decoration:underline;">
            DAFTAR PEMENANG LUCKY DRAW
          </td>
        </tr>
        <tr>
          <td colspan="8" style="padding:0 4px 10px 4px;text-align:center;font-size:10pt;color:#334155;">
            ${prize.isGrandPrize ? '★ GRAND DOOR PRIZE ★ — ' : ''}Kategori: <strong>${escapeHtml(prize.tierName)} — ${escapeHtml(prize.productName)}</strong>
          </td>
        </tr>

        <!-- METADATA -->
        <tr>
          <td colspan="2" style="padding:3px 4px;font-size:9.5pt;color:#334155;"><strong>Nama Acara</strong></td>
          <td colspan="3" style="padding:3px 4px;font-size:9.5pt;color:#102A43;">: ${escapeHtml(eventName)}</td>
          <td colspan="1" style="padding:3px 4px;font-size:9.5pt;color:#334155;"><strong>Kuota</strong></td>
          <td colspan="2" style="padding:3px 4px;font-size:9.5pt;color:#102A43;">: ${winners.length} / ${prize.quota} Pemenang</td>
        </tr>
        <tr>
          <td colspan="2" style="padding:3px 4px 10px 4px;font-size:9.5pt;color:#334155;"><strong>Kategori Hadiah</strong></td>
          <td colspan="3" style="padding:3px 4px 10px 4px;font-size:9.5pt;color:#102A43;">: ${escapeHtml(prize.tierName)} — ${escapeHtml(prize.productName)}</td>
          <td colspan="1" style="padding:3px 4px 10px 4px;font-size:9.5pt;color:#334155;"><strong>Tanggal Cetak</strong></td>
          <td colspan="2" style="padding:3px 4px 10px 4px;font-size:9.5pt;color:#102A43;">: ${escapeHtml(dateLabel)}</td>
        </tr>

        <!-- HEADER TABEL -->
        <tr>
          <th style="border:1px solid #003561;background:#004B87;color:#FFFFFF;padding:8px 6px;font-size:9.5pt;text-align:center;width:36px;">No</th>
          <th style="border:1px solid #003561;background:#004B87;color:#FFFFFF;padding:8px 8px;font-size:9.5pt;text-align:center;width:90px;">No. Badge</th>
          <th style="border:1px solid #003561;background:#004B87;color:#FFFFFF;padding:8px 10px;font-size:9.5pt;text-align:left;width:190px;">Nama Lengkap</th>
          <th style="border:1px solid #003561;background:#004B87;color:#FFFFFF;padding:8px 8px;font-size:9.5pt;text-align:left;width:160px;">Unit Kerja</th>
          <th style="border:1px solid #003561;background:#004B87;color:#FFFFFF;padding:8px 6px;font-size:9.5pt;text-align:center;width:72px;">Kategori</th>
          <th style="border:1px solid #003561;background:#004B87;color:#FFFFFF;padding:8px 6px;font-size:9.5pt;text-align:center;width:88px;">Waktu Undi</th>
          <th style="border:1px solid #003561;background:#004B87;color:#FFFFFF;padding:8px 6px;font-size:9.5pt;text-align:center;width:110px;">Status</th>
          <th style="border:1px solid #003561;background:#004B87;color:#FFFFFF;padding:8px 8px;font-size:9.5pt;text-align:center;width:140px;">Tanda Tangan</th>
        </tr>
        ${winners.length > 0 ? rowsHtml : emptyRow}

        <!-- SPASI & CATATAN -->
        <tr><td colspan="8" style="height:10px;"></td></tr>
        <tr>
          <td colspan="8" style="font-size:8.5pt;color:#475569;font-style:italic;padding:2px 4px;">
            Demikian daftar pemenang kategori ini dibuat dengan sebenarnya untuk dipergunakan sebagaimana mestinya. Penandatanganan dilakukan secara offline setelah dokumen dicetak.
          </td>
        </tr>
        <tr><td colspan="8" style="height:18px;"></td></tr>

        <!-- BLOK TTD RESMI OFFLINE -->
        <tr>
          <td colspan="5"></td>
          <td colspan="3" style="text-align:center;font-size:9.5pt;color:#102A43;padding-bottom:6px;">
            Krueng Geukueh, ${escapeHtml(dateLabel)}
          </td>
        </tr>
        <tr>
          <td colspan="3" style="text-align:center;font-size:9.5pt;font-weight:bold;color:#102A43;">Mengetahui,<br/>Ketua Panitia</td>
          <td colspan="2" style="text-align:center;font-size:9.5pt;font-weight:bold;color:#102A43;">Saksi,<br/>Perwakilan Manajemen</td>
          <td colspan="3" style="text-align:center;font-size:9.5pt;font-weight:bold;color:#102A43;">Dibuat Oleh,<br/>Sekretaris / Operator</td>
        </tr>
        <tr>
          <td colspan="8" style="height:58px;"></td>
        </tr>
        <tr>
          <td colspan="3" style="text-align:center;font-size:9.5pt;color:#102A43;">( ________________________ )<br/><span style="font-size:8.5pt;color:#64748B;">No. Badge:</span></td>
          <td colspan="2" style="text-align:center;font-size:9.5pt;color:#102A43;">( ________________________ )<br/><span style="font-size:8.5pt;color:#64748B;">No. Badge:</span></td>
          <td colspan="3" style="text-align:center;font-size:9.5pt;color:#102A43;">( ________________________ )<br/><span style="font-size:8.5pt;color:#64748B;">No. Badge:</span></td>
        </tr>
      </table>
    </div>`;
}

export function exportWinnersByCategoryExcel(params: {
  eventName: string;
  eventYear: number;
  prizes: Prize[];
  results: DrawResult[];
  targetPrizeId?: string;
}) {
  const { eventName, eventYear, prizes, results, targetPrizeId } = params;
  const dateLabel = new Date().toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const sortedPrizes = [...prizes].sort((a, b) => {
    if (a.isGrandPrize !== b.isGrandPrize) return a.isGrandPrize ? -1 : 1;
    return a.order - b.order;
  });

  const selectedPrizes = targetPrizeId
    ? sortedPrizes.filter((p) => p.id === targetPrizeId)
    : sortedPrizes.filter((p) =>
        results.some((r) => r.prizeId === p.id && (r.status === 'CONFIRMED' || r.status === 'PENDING')),
      );

  if (selectedPrizes.length === 0) return false;

  const sectionsHtml = selectedPrizes
    .map((prize, idx) => {
      const winners = results
        .filter((r) => r.prizeId === prize.id && (r.status === 'CONFIRMED' || r.status === 'PENDING'))
        .sort((a, b) => a.slotIndex - b.slotIndex);
      return buildCategoryLetterheadSection({
        prize,
        winners,
        eventName,
        eventYear,
        dateLabel,
        pageBreakAfter: idx < selectedPrizes.length - 1,
      });
    })
    .join('\n');

  const docHtml = `<html xmlns:o="urn:schemas-microsoft-com:office:office"
xmlns:x="urn:schemas-microsoft-com:office:excel"
xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8" />
<!--[if gte mso 9]>
<xml>
  <x:ExcelWorkbook>
    <x:ExcelWorksheets>
      <x:ExcelWorksheet>
        <x:Name>Daftar Pemenang</x:Name>
        <x:WorksheetOptions>
          <x:DisplayGridlines/>
          <x:Print>
            <x:ValidPrinterInfo/>
            <x:PaperSizeIndex>9</x:PaperSizeIndex>
            <x:HorizontalResolution>600</x:HorizontalResolution>
            <x:VerticalResolution>600</x:VerticalResolution>
          </x:Print>
        </x:WorksheetOptions>
      </x:ExcelWorksheet>
    </x:ExcelWorksheets>
  </x:ExcelWorkbook>
</xml>
<![endif]-->
<style>
  @page { size: A4 landscape; margin: 1.2cm; }
  body { font-family: Calibri, Arial, sans-serif; color: #102A43; }
</style>
</head>
<body>
${sectionsHtml}
</body>
</html>`;

  const fileSuffix =
    selectedPrizes.length === 1
      ? `${sanitizeFileSegment(selectedPrizes[0].tierName)}_${sanitizeFileSegment(selectedPrizes[0].productName)}`
      : `Semua_Kategori_${sanitizeFileSegment(eventName)}`;

  const blob = new Blob(['\ufeff', docHtml], {
    type: 'application/vnd.ms-excel;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Berita_Acara_Pemenang_${fileSuffix}.xls`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export function exportFullReportWorkbook(params: {
  eventName: string;
  participants: Participant[];
  prizes: Prize[];
  results: DrawResult[];
  logs: ActivityLog[];
  includeCardNumber: boolean;
}) {
  const wb = XLSX.utils.book_new();

  const prizeData = params.prizes.map((p) => {
    const active = params.results.filter(
      (r) => r.prizeId === p.id && (r.status === 'PENDING' || r.status === 'CONFIRMED'),
    ).length;
    const confirmed = params.results.filter(
      (r) => r.prizeId === p.id && r.status === 'CONFIRMED',
    ).length;
    return {
      Urutan: p.order,
      Tingkatan: p.tierName,
      'Nama Hadiah': p.productName,
      Kuota: p.quota,
      Terkonfirmasi: confirmed,
      Pending: active - confirmed,
      'Sisa Kuota': Math.max(0, p.quota - active),
      'Grand Door Prize': p.isGrandPrize ? 'Ya' : 'Tidak',
    };
  });
  const wsPrize = XLSX.utils.json_to_sheet(prizeData);
  XLSX.utils.book_append_sheet(wb, wsPrize, 'Rekap Hadiah');

  const winData = params.results.map((r, i) => ({
    No: i + 1,
    Hadiah: `${r.prizeTierName} — ${r.prizeProductName}`,
    Nama: r.participantName,
    Badge: r.participantBadge,
    'Unit Kerja': r.participantUnit,
    Kategori: r.participantCategory,
    Status: r.status,
    Pengambilan: r.claimStatus,
    Operator: r.drawnBy,
    'Waktu WIB': new Date(r.drawnAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }),
  }));
  const wsWin = XLSX.utils.json_to_sheet(winData);
  forceTextColumns(wsWin, ['D'], winData.length);
  XLSX.utils.book_append_sheet(wb, wsWin, 'Pemenang');

  const pData = params.participants.map((p, i) => {
    const row: Record<string, string | number> = {
      No: i + 1,
      Nama: p.name,
      Badge: p.badge,
      'Unit Kerja': p.unitKerja,
    };
    if (params.includeCardNumber) row['Card Number'] = p.cardNumber;
    row.Kategori = p.category;
    row.Kehadiran = p.attended ? 'Hadir' : 'Belum Hadir';
    row['Topi TKO'] = p.category === 'TKO' ? (p.hatDistributed ? 'Sudah Diambil' : 'Belum Diambil') : 'Tidak Berhak';
    return row;
  });
  const wsP = XLSX.utils.json_to_sheet(pData);
  forceTextColumns(wsP, params.includeCardNumber ? ['C', 'E'] : ['C'], pData.length);
  XLSX.utils.book_append_sheet(wb, wsP, 'Peserta');

  const logData = params.logs.slice(0, 500).map((l) => ({
    'Waktu WIB': new Date(l.timestamp).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }),
    Pengguna: l.actorName,
    Peran: l.actorRole,
    Kategori: l.category,
    Aksi: l.action,
    Deskripsi: l.description,
  }));
  const wsLog = XLSX.utils.json_to_sheet(logData);
  XLSX.utils.book_append_sheet(wb, wsLog, 'Audit Log');

  XLSX.writeFile(wb, `Laporan_Lengkap_${params.eventName.replace(/\s+/g, '_')}.xlsx`);
}
