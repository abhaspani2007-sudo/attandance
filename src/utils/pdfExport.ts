import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { ClassSession } from '../types/attendance';
import { formatReadableDate, formatReadableTime } from './storage';

export function downloadAttendancePdf(
  session: ClassSession,
  roster: Record<number, string>
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;

  const presentSet = new Set(session.presentRollNos);
  const totalStrength = session.maxStudents;
  const totalPresent = session.presentRollNos.filter(
    (n) => n >= 1 && n <= totalStrength
  ).length;
  const totalAbsent = Math.max(0, totalStrength - totalPresent);
  const attendancePct =
    totalStrength > 0 ? ((totalPresent / totalStrength) * 100).toFixed(1) : '0.0';

  // Formal Header Banner
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text('CLASSROOM ATTENDANCE SHEET', marginX, 18);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Generated on ${formatReadableDate(session.date)} at ${formatReadableTime(session.time)}`,
    pageWidth - marginX,
    18,
    { align: 'right' }
  );

  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.4);
  doc.line(marginX, 22, pageWidth - marginX, 22);

  // Class Metadata Block
  const metaY = 27;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, metaY, contentWidth, 24, 2, 2, 'FD');

  doc.setFontSize(8.5);
  const col1X = marginX + 4;
  const col2X = marginX + contentWidth * 0.36;
  const col3X = marginX + contentWidth * 0.72;

  const drawMetaPair = (label: string, value: string, x: number, y: number) => {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text(label, x, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(value || '—', x, y + 4.5);
  };

  drawMetaPair('COURSE', session.course, col1X, metaY + 6);
  drawMetaPair('SECTION', session.section, col2X, metaY + 6);
  drawMetaPair('DATE', formatReadableDate(session.date), col3X, metaY + 6);

  drawMetaPair('SUBJECT', session.subject, col1X, metaY + 16.5);
  drawMetaPair('TIME', formatReadableTime(session.time), col3X, metaY + 16.5);

  // Summary Stats Strip
  const statsY = metaY + 28;
  const boxW = contentWidth / 4;
  const stats = [
    { label: 'MAX STRENGTH', value: String(totalStrength), color: [15, 23, 42] as [number, number, number] },
    { label: 'TOTAL PRESENT', value: String(totalPresent), color: [21, 128, 61] as [number, number, number] },
    { label: 'TOTAL ABSENT', value: String(totalAbsent), color: [185, 28, 28] as [number, number, number] },
    { label: 'ATTENDANCE %', value: `${attendancePct}%`, color: [15, 23, 42] as [number, number, number] },
  ];

  stats.forEach((stat, idx) => {
    const x = marginX + idx * boxW;
    doc.setDrawColor(226, 232, 240);
    doc.setFillColor(255, 255, 255);
    doc.rect(x, statsY, boxW, 14, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(stat.label, x + 3.5, statsY + 5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(stat.color[0], stat.color[1], stat.color[2]);
    doc.text(stat.value, x + 3.5, statsY + 11.2);
  });

  // Table Rows
  const hasAnyNames = Object.keys(roster).some((k) => {
    const num = Number.parseInt(k, 10);
    return num >= 1 && num <= totalStrength && Boolean(roster[num]?.trim());
  });

  const tableHead = hasAnyNames
    ? [['Roll No.', 'Student Name', 'Status']]
    : [['Roll No.', 'Student Name', 'Status']];

  const tableBody: string[][] = [];
  for (let roll = 1; roll <= totalStrength; roll += 1) {
    const isPresent = presentSet.has(roll);
    tableBody.push([
      String(roll),
      roster[roll]?.trim() || '—',
      isPresent ? 'Present' : 'Absent',
    ]);
  }

  autoTable(doc, {
    startY: statsY + 19,
    margin: { left: marginX, right: marginX, bottom: 26 },
    head: tableHead,
    body: tableBody,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 9,
      cellPadding: { top: 2.3, right: 3.5, bottom: 2.3, left: 3.5 },
      lineColor: [203, 213, 225],
      lineWidth: 0.25,
      textColor: [15, 23, 42],
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
    },
    columnStyles: {
      0: { cellWidth: 26, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 'auto', halign: 'left' },
      2: { cellWidth: 36, halign: 'center', fontStyle: 'bold' },
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 2) {
        const text = String(data.cell.raw);
        if (text === 'Present') {
          data.cell.styles.textColor = [21, 128, 61];
          data.cell.styles.fillColor = [240, 253, 244];
        } else {
          data.cell.styles.textColor = [185, 28, 28];
          data.cell.styles.fillColor = [254, 242, 242];
        }
      }
      if (data.section === 'body' && data.column.index === 1 && !hasAnyNames) {
        data.cell.styles.textColor = [148, 163, 184];
      }
    },
  });

  // Signature Footer on the final page
  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? statsY + 30;
  let sigY = finalY + 18;

  if (sigY + 22 > pageHeight - 12) {
    doc.addPage();
    sigY = 30;
  }

  doc.setDrawColor(100, 116, 139);
  doc.setLineWidth(0.35);

  const lineLen = 62;
  const leftSigX = marginX;
  const rightSigX = pageWidth - marginX - lineLen;

  doc.line(leftSigX, sigY, leftSigX + lineLen, sigY);
  doc.line(rightSigX, sigY, rightSigX + lineLen, sigY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text('Faculty Signature', leftSigX, sigY + 5);
  doc.text('Class Representative Signature', rightSigX, sigY + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Date: ${formatReadableDate(session.date)}`, leftSigX, sigY + 9.5);

  // Page numbers on all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `${session.course} · ${session.section} · ${session.subject}`,
      marginX,
      pageHeight - 8
    );
    doc.text(
      `Page ${p} of ${totalPages}`,
      pageWidth - marginX,
      pageHeight - 8,
      { align: 'right' }
    );
  }

  const safeSlug = `${session.course}-${session.section}-${session.subject}-${session.date}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  doc.save(`attendance-${safeSlug || 'sheet'}.pdf`);
}
