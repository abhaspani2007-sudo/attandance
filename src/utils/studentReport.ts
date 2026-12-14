import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { ClassSession, SavedAttendanceSheet } from '../types/attendance';

export interface SubjectSummary {
  name: string;
  totalClasses: number;
}

export interface StudentSubjectStats {
  present: number;
  total: number;
  percentage: number;
}

export interface StudentReportRow {
  rollNo: number;
  name: string;
  bySubject: Record<string, StudentSubjectStats>;
  totalPresent: number;
  totalClasses: number;
  totalPercentage: number;
}

export interface StudentAttendanceReport {
  course: string;
  section: string;
  maxStrength: number;
  totalClassesHeld: number;
  subjects: SubjectSummary[];
  students: StudentReportRow[];
  averagePercentage: number;
  below75Count: number;
}

function normalizeKey(value: string): string {
  return value.trim().toUpperCase();
}

export function buildStudentAttendanceReport(params: {
  course: string;
  section: string;
  savedSheets: SavedAttendanceSheet[];
  currentSession: ClassSession;
  activeSheetId: string | null;
  includeCurrentSession: boolean;
  roster: Record<number, string>;
}): StudentAttendanceReport {
  const {
    course,
    section,
    savedSheets,
    currentSession,
    activeSheetId,
    includeCurrentSession,
    roster,
  } = params;

  const targetCourse = normalizeKey(course);
  const targetSection = normalizeKey(section);

  const matchingSaved = savedSheets.filter(
    (s) =>
      normalizeKey(s.course) === targetCourse &&
      normalizeKey(s.section) === targetSection
  );

  // Merge sheets without double-counting the currently open saved sheet
  const sessionsToCount: Array<{
    subject: string;
    maxStudents: number;
    presentRollNos: number[];
    rosterSnapshot?: Record<number, string>;
  }> = [];

  let currentReplacedSaved = false;

  for (const sheet of matchingSaved) {
    if (
      includeCurrentSession &&
      activeSheetId &&
      sheet.id === activeSheetId &&
      normalizeKey(currentSession.course) === targetCourse &&
      normalizeKey(currentSession.section) === targetSection
    ) {
      sessionsToCount.push({
        subject: currentSession.subject.trim() || 'Untitled Subject',
        maxStudents: currentSession.maxStudents,
        presentRollNos: currentSession.presentRollNos,
        rosterSnapshot: sheet.rosterSnapshot,
      });
      currentReplacedSaved = true;
    } else {
      sessionsToCount.push({
        subject: sheet.subject.trim() || 'Untitled Subject',
        maxStudents: sheet.maxStudents,
        presentRollNos: sheet.presentRollNos,
        rosterSnapshot: sheet.rosterSnapshot,
      });
    }
  }

  if (
    includeCurrentSession &&
    !currentReplacedSaved &&
    normalizeKey(currentSession.course) === targetCourse &&
    normalizeKey(currentSession.section) === targetSection
  ) {
    sessionsToCount.push({
      subject: currentSession.subject.trim() || 'Untitled Subject',
      maxStudents: currentSession.maxStudents,
      presentRollNos: currentSession.presentRollNos,
    });
  }

  // Merge roster names from saved snapshots + active roster (active roster takes priority)
  const mergedRoster: Record<number, string> = {};
  for (const s of sessionsToCount) {
    if (!s.rosterSnapshot) continue;
    for (const [k, name] of Object.entries(s.rosterSnapshot)) {
      const roll = Number.parseInt(k, 10);
      if (Number.isInteger(roll) && name.trim()) {
        mergedRoster[roll] = name.trim();
      }
    }
  }
  for (const [k, name] of Object.entries(roster)) {
    const roll = Number.parseInt(k, 10);
    if (Number.isInteger(roll) && name.trim()) {
      mergedRoster[roll] = name.trim();
    }
  }

  let maxStrength =
    normalizeKey(currentSession.course) === targetCourse &&
    normalizeKey(currentSession.section) === targetSection
      ? currentSession.maxStudents
      : 0;
  for (const s of sessionsToCount) {
    if (s.maxStudents > maxStrength) maxStrength = s.maxStudents;
  }

  // Count classes per subject and attendance per roll per subject
  const subjectTotals = new Map<string, number>();
  const subjectPresentCounts = new Map<string, Map<number, number>>();

  for (const s of sessionsToCount) {
    const subj = s.subject;
    subjectTotals.set(subj, (subjectTotals.get(subj) ?? 0) + 1);
    if (!subjectPresentCounts.has(subj)) {
      subjectPresentCounts.set(subj, new Map<number, number>());
    }
    const counts = subjectPresentCounts.get(subj)!;
    const uniquePresent = new Set(s.presentRollNos);
    for (const roll of uniquePresent) {
      if (roll >= 1 && roll <= maxStrength) {
        counts.set(roll, (counts.get(roll) ?? 0) + 1);
      }
    }
  }

  const subjects: SubjectSummary[] = Array.from(subjectTotals.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([name, totalClasses]) => ({ name, totalClasses }));

  const totalClassesHeld = sessionsToCount.length;
  const students: StudentReportRow[] = [];

  let pctSum = 0;
  let below75Count = 0;

  for (let roll = 1; roll <= maxStrength; roll += 1) {
    const bySubject: Record<string, StudentSubjectStats> = {};
    let totalPresent = 0;

    for (const subj of subjects) {
      const present = subjectPresentCounts.get(subj.name)?.get(roll) ?? 0;
      totalPresent += present;
      const pct =
        subj.totalClasses > 0 ? (present / subj.totalClasses) * 100 : 0;
      bySubject[subj.name] = {
        present,
        total: subj.totalClasses,
        percentage: pct,
      };
    }

    const totalPercentage =
      totalClassesHeld > 0 ? (totalPresent / totalClassesHeld) * 100 : 0;

    pctSum += totalPercentage;
    if (totalClassesHeld > 0 && totalPercentage < 75) {
      below75Count += 1;
    }

    students.push({
      rollNo: roll,
      name: mergedRoster[roll] ?? '',
      bySubject,
      totalPresent,
      totalClasses: totalClassesHeld,
      totalPercentage,
    });
  }

  const averagePercentage =
    students.length > 0 && totalClassesHeld > 0 ? pctSum / students.length : 0;

  return {
    course,
    section,
    maxStrength,
    totalClassesHeld,
    subjects,
    students,
    averagePercentage,
    below75Count,
  };
}

function escapeCsv(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportStudentReportCsv(report: StudentAttendanceReport): void {
  const headers = [
    'Roll No.',
    'Student Name',
    ...report.subjects.map((s) => `${s.name} (/${s.totalClasses})`),
    ...report.subjects.map((s) => `${s.name} %`),
    `Total Attended (/${report.totalClassesHeld})`,
    'Total %',
  ];

  const rows = report.students.map((student) => {
    const subjCounts = report.subjects.map((s) =>
      String(student.bySubject[s.name]?.present ?? 0)
    );
    const subjPcts = report.subjects.map(
      (s) => `${(student.bySubject[s.name]?.percentage ?? 0).toFixed(1)}%`
    );
    return [
      String(student.rollNo),
      student.name || '',
      ...subjCounts,
      ...subjPcts,
      String(student.totalPresent),
      `${student.totalPercentage.toFixed(1)}%`,
    ]
      .map(escapeCsv)
      .join(',');
  });

  const csv = [headers.map(escapeCsv).join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const slug = `${report.course}-${report.section}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  link.download = `student-attendance-report-${slug || 'class'}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadStudentReportPdf(
  report: StudentAttendanceReport
): void {
  const useLandscape = report.subjects.length >= 3;
  const doc = new jsPDF({
    orientation: useLandscape ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(15, 23, 42);
  doc.text('STUDENT-WISE SUBJECT ATTENDANCE REPORT', marginX, 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Generated ${new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })}`,
    pageWidth - marginX,
    17,
    { align: 'right' }
  );

  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.35);
  doc.line(marginX, 21, pageWidth - marginX, 21);

  // Summary strip
  const statsY = 25;
  const boxW = contentWidth / 4;
  const stats = [
    { label: 'CLASS', value: `${report.course} · ${report.section}` },
    { label: 'TOTAL CLASSES', value: `${report.totalClassesHeld} (${report.subjects.length} subjects)` },
    { label: 'CLASS AVERAGE', value: `${report.averagePercentage.toFixed(1)}%` },
    { label: 'BELOW 75%', value: `${report.below75Count} / ${report.maxStrength}` },
  ];

  stats.forEach((stat, idx) => {
    const x = marginX + idx * boxW;
    doc.setDrawColor(226, 232, 240);
    doc.setFillColor(248, 250, 252);
    doc.rect(x, statsY, boxW, 13, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(stat.label, x + 3, statsY + 4.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(stat.value, x + 3, statsY + 10.2);
  });

  const head = [
    [
      'Roll No.',
      'Student Name',
      ...report.subjects.map((s) => `${s.name}\n(${s.totalClasses})`),
      `Total\n(${report.totalClassesHeld})`,
      'Total %',
    ],
  ];

  const body = report.students.map((student) => [
    String(student.rollNo),
    student.name || '—',
    ...report.subjects.map((s) => {
      const stats = student.bySubject[s.name];
      if (!stats) return '0/0 (0%)';
      return `${stats.present}/${stats.total} (${stats.percentage.toFixed(0)}%)`;
    }),
    `${student.totalPresent}/${student.totalClasses}`,
    `${student.totalPercentage.toFixed(1)}%`,
  ]);

  const totalPctColIndex = 2 + report.subjects.length + 1;

  autoTable(doc, {
    startY: statsY + 18,
    margin: { left: marginX, right: marginX, bottom: 24 },
    head,
    body,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: report.subjects.length > 5 ? 7.5 : 8.5,
      cellPadding: 2.2,
      lineColor: [203, 213, 225],
      lineWidth: 0.25,
      textColor: [15, 23, 42],
      valign: 'middle',
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'center',
    },
    columnStyles: {
      0: { cellWidth: 18, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: useLandscape ? 40 : 44, halign: 'left' },
      [totalPctColIndex]: { cellWidth: 22, halign: 'center', fontStyle: 'bold' },
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === totalPctColIndex) {
        const val = Number.parseFloat(String(data.cell.raw));
        if (!Number.isNaN(val)) {
          if (val >= 75) {
            data.cell.styles.textColor = [21, 128, 61];
            data.cell.styles.fillColor = [240, 253, 244];
          } else if (val >= 60) {
            data.cell.styles.textColor = [180, 83, 9];
            data.cell.styles.fillColor = [255, 251, 235];
          } else {
            data.cell.styles.textColor = [185, 28, 28];
            data.cell.styles.fillColor = [254, 242, 242];
          }
        }
      }
    },
  });

  // Signature block
  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? statsY + 30;
  let sigY = finalY + 16;
  if (sigY + 18 > pageHeight - 12) {
    doc.addPage();
    sigY = 28;
  }

  const lineLen = 60;
  doc.setDrawColor(100, 116, 139);
  doc.setLineWidth(0.35);
  doc.line(marginX, sigY, marginX + lineLen, sigY);
  doc.line(pageWidth - marginX - lineLen, sigY, pageWidth - marginX, sigY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text('Faculty Signature', marginX, sigY + 5);
  doc.text('Head of Department / Coordinator', pageWidth - marginX - lineLen, sigY + 5);

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `${report.course} · ${report.section} · Subject-Wise Attendance Report`,
      marginX,
      pageHeight - 8
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - marginX, pageHeight - 8, {
      align: 'right',
    });
  }

  const slug = `${report.course}-${report.section}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  doc.save(`student-attendance-report-${slug || 'class'}.pdf`);
}
