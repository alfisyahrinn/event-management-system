import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { PIM_LOGO_URL } from '../data/constants.ts';
import type { DrawResult, Prize } from '../types/index.ts';

function sanitizeFileSegment(raw: string): string {
  return (
    raw
      .replace(/[^a-zA-Z0-9\s-_]/g, '')
      .trim()
      .replace(/\s+/g, '_')
      .slice(0, 48) || 'Kategori'
  );
}

async function loadLogoDataUrl(): Promise<string | null> {
  try {
    const res = await fetch(PIM_LOGO_URL);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function exportWinnersByCategoryPdf(params: {
  eventName: string;
  eventYear: number;
  prizes: Prize[];
  results: DrawResult[];
  targetPrizeId?: string;
}): Promise<boolean> {
  const { eventName, eventYear, prizes, results, targetPrizeId } = params;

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

  const logoDataUrl = await loadLogoDataUrl();
  const dateLabel = new Date().toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 297
  const pageHeight = doc.internal.pageSize.getHeight(); // 210
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;

  selectedPrizes.forEach((prize, pageIdx) => {
    if (pageIdx > 0) {
      doc.addPage('a4', 'landscape');
    }

    const winners = results
      .filter((r) => r.prizeId === prize.id && (r.status === 'CONFIRMED' || r.status === 'PENDING'))
      .sort((a, b) => a.slotIndex - b.slotIndex);

    // Top accent bar
    doc.setFillColor(0, 75, 135);
    doc.rect(marginX, 10, contentWidth, 2.2, 'F');

    // Kop Surat Logo
    if (logoDataUrl) {
      try {
        doc.addImage(logoDataUrl, 'PNG', marginX + 2, 14, 17, 17);
      } catch {
        // Skip image gracefully if PDF encoder cannot read format
      }
    }

    // Kop Surat Text
    doc.setTextColor(0, 75, 135);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text('PT PUPUK ISKANDAR MUDA', pageWidth / 2, 19.5, { align: 'center' });

    doc.setTextColor(16, 42, 67);
    doc.setFontSize(10.5);
    doc.text(`PANITIA PELAKSANA ${eventName.toUpperCase()}`, pageWidth / 2, 24.8, { align: 'center' });

    doc.setTextColor(71, 85, 105);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(
      `Jl. Medan - Banda Aceh, Krueng Geukueh, Dewantara, Aceh Utara 24354  •  Tahun ${eventYear}`,
      pageWidth / 2,
      29.2,
      { align: 'center' },
    );

    // Double line under Kop Surat
    doc.setDrawColor(0, 75, 135);
    doc.setLineWidth(0.9);
    doc.line(marginX, 32.5, pageWidth - marginX, 32.5);
    doc.setLineWidth(0.3);
    doc.line(marginX, 33.8, pageWidth - marginX, 33.8);

    // Document Title
    doc.setTextColor(16, 42, 67);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('DAFTAR PEMENANG LUCKY DRAW', pageWidth / 2, 41.5, { align: 'center' });

    // Underline title
    const titleW = doc.getTextWidth('DAFTAR PEMENANG LUCKY DRAW');
    doc.setDrawColor(16, 42, 67);
    doc.setLineWidth(0.4);
    doc.line(pageWidth / 2 - titleW / 2, 42.6, pageWidth / 2 + titleW / 2, 42.6);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    const subtitlePrefix = prize.isGrandPrize ? 'GRAND DOOR PRIZE — ' : '';
    doc.text(`${subtitlePrefix}Kategori: ${prize.tierName} — ${prize.productName}`, pageWidth / 2, 47.2, {
      align: 'center',
    });

    // Metadata Row
    doc.setFontSize(9);
    doc.setTextColor(16, 42, 67);
    doc.setFont('helvetica', 'bold');
    doc.text('Nama Acara', marginX, 54.5);
    doc.text('Kategori Hadiah', marginX, 59.2);
    doc.setFont('helvetica', 'normal');
    doc.text(`: ${eventName}`, marginX + 30, 54.5);
    doc.text(`: ${prize.tierName} — ${prize.productName}`, marginX + 30, 59.2);

    doc.setFont('helvetica', 'bold');
    doc.text('Kuota', pageWidth - marginX - 66, 54.5);
    doc.text('Tanggal Cetak', pageWidth - marginX - 66, 59.2);
    doc.setFont('helvetica', 'normal');
    doc.text(`: ${winners.length} / ${prize.quota} Pemenang`, pageWidth - marginX - 42, 54.5);
    doc.text(`: ${dateLabel}`, pageWidth - marginX - 42, 59.2);

    // Table Rows
    const tableBody =
      winners.length > 0
        ? winners.map((r, idx) => {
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
                ? 'Pending'
                : r.status === 'DISQUALIFIED'
                ? 'Gugur'
                : 'Batal';
            return [
              String(idx + 1),
              r.participantBadge,
              r.participantName,
              r.participantUnit,
              r.participantCategory,
              `${timeStr} WIB`,
              statusText,
              `${idx + 1}. ........................`,
            ];
          })
        : [['-', '-', 'Belum ada pemenang tercatat pada kategori hadiah ini.', '-', '-', '-', '-', '']];

    autoTable(doc, {
      startY: 63,
      margin: { left: marginX, right: marginX },
      head: [['No', 'No. Badge', 'Nama Lengkap', 'Unit Kerja', 'Kat.', 'Waktu Undi', 'Status', 'Tanda Tangan']],
      body: tableBody,
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 9,
        cellPadding: { top: 3.5, bottom: 3.5, left: 2.5, right: 2.5 },
        lineColor: [51, 65, 85],
        lineWidth: 0.25,
        textColor: [16, 42, 67],
        valign: 'middle',
      },
      headStyles: {
        fillColor: [0, 75, 135],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'center',
        lineColor: [0, 53, 97],
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 11 },
        1: { halign: 'center', fontStyle: 'bold', cellWidth: 26 },
        2: { halign: 'left', fontStyle: 'bold', cellWidth: 62 },
        3: { halign: 'left', cellWidth: 52 },
        4: { halign: 'center', cellWidth: 16 },
        5: { halign: 'center', cellWidth: 26 },
        6: { halign: 'center', cellWidth: 28 },
        7: { halign: 'left', valign: 'bottom', cellWidth: 'auto', minCellHeight: 12, textColor: [100, 116, 139] },
      },
    });

    const afterTableY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120;
    let sigStartY = afterTableY + 7;

    // Ensure signature block doesn't get cut off at bottom of page
    if (sigStartY + 46 > pageHeight - 10) {
      doc.addPage('a4', 'landscape');
      sigStartY = 20;
    }

    // Footer disclaimer note
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(
      'Demikian daftar pemenang kategori ini dibuat dengan sebenarnya untuk dipergunakan sebagaimana mestinya. Penandatanganan dilakukan secara offline setelah dokumen dicetak.',
      marginX,
      sigStartY,
    );

    // Date right-aligned
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(16, 42, 67);
    doc.text(`Krueng Geukueh, ${dateLabel}`, pageWidth - marginX - 42, sigStartY + 8, { align: 'center' });

    // 3 Official Signature Columns
    const col1X = marginX + 42;
    const col2X = pageWidth / 2;
    const col3X = pageWidth - marginX - 42;
    const labelY = sigStartY + 14;
    const lineY = sigStartY + 34;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('Mengetahui,', col1X, labelY, { align: 'center' });
    doc.text('Ketua Panitia', col1X, labelY + 4.2, { align: 'center' });

    doc.text('Saksi,', col2X, labelY, { align: 'center' });
    doc.text('Perwakilan Manajemen', col2X, labelY + 4.2, { align: 'center' });

    doc.text('Dibuat Oleh,', col3X, labelY, { align: 'center' });
    doc.text('Sekretaris / Operator', col3X, labelY + 4.2, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.text('( ________________________ )', col1X, lineY, { align: 'center' });
    doc.text('( ________________________ )', col2X, lineY, { align: 'center' });
    doc.text('( ________________________ )', col3X, lineY, { align: 'center' });

    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('No. Badge:', col1X - 24, lineY + 4.2);
    doc.text('No. Badge:', col2X - 24, lineY + 4.2);
    doc.text('No. Badge:', col3X - 24, lineY + 4.2);
  });

  const fileSuffix =
    selectedPrizes.length === 1
      ? `${sanitizeFileSegment(selectedPrizes[0].tierName)}_${sanitizeFileSegment(selectedPrizes[0].productName)}`
      : `Semua_Kategori_${sanitizeFileSegment(eventName)}`;

  doc.save(`Berita_Acara_Pemenang_${fileSuffix}.pdf`);
  return true;
}
