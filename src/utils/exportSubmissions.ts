export interface ExportSubmission {
  name: string;
  surname: string;
  firstName: string;
  phone: string;
  email: string;
  address: string;
  birthdate: string;
  dateOfBaptism?: string;
  attendeesStatus: string;
  department?: string;
  infoRequested: string[];
  prayerRequest: string;
  dateOfSubmission: string;
  submittedAt?: string;
}

export const exportHeaders = [
  'Name', 'Phone', 'Email', 'Address', 'Birthdate', 'Date of Baptism',
  'Attendees Status', 'Department', 'Info Requested', 'Prayer Request',
  'Date of Submission', 'Submitted At'
];

export function exportRows(submissions: ExportSubmission[]): string[][] {
  const departments: Record<string, string> = {
    amd: "Apostolic Men's Department (AMD)",
    lmd: 'Ladies Ministries Department (LMD)',
    ymd: 'Youth Ministries Department (YMD)'
  };
  const compare = new Intl.Collator('en', { sensitivity: 'base' }).compare;
  return [...submissions].sort((a, b) =>
    compare(a.surname.trim(), b.surname.trim()) ||
    compare(a.firstName.trim(), b.firstName.trim())
  ).map(s => [
    s.name.trim(), s.phone || '', s.email || '', s.address || '',
    s.birthdate || '', s.dateOfBaptism || '', s.attendeesStatus || '',
    departments[s.department?.trim().toLowerCase() || ''] || s.department || '',
    (s.infoRequested || []).join(', '), s.prayerRequest || '',
    s.dateOfSubmission || '', s.submittedAt || ''
  ]);
}

export async function createExportFile(submissions: ExportSubmission[], format: 'pdf' | 'xlsx'): Promise<Blob> {
  const rows = exportRows(submissions);
  if (format === 'xlsx') {
    const { default: ExcelJS } = await import('exceljs');
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Submissions', {
      views: [{ state: 'frozen', ySplit: 1 }],
      pageSetup: { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 }
    });
    sheet.addTable({
      name: 'Submissions', ref: 'A1', headerRow: true,
      style: { theme: 'TableStyleMedium2', showRowStripes: true },
      columns: exportHeaders.map(name => ({ name, filterButton: true })), rows
    });
    const widths = [30, 18, 32, 48, 16, 18, 22, 38, 40, 50, 20, 28];
    sheet.columns.forEach((column, i) => { column.width = widths[i]; });
    sheet.eachRow((row, index) => {
      row.alignment = { vertical: 'top', wrapText: true };
      row.height = index === 1 ? 32 : 30;
      row.eachCell((cell, column) => {
        cell.numFmt = '@';
        if (index > 1) row.height = Math.max(row.height || 30,
          Math.ceil(String(cell.value).length / (widths[column - 1] - 2)) * 16 + 8);
      });
    });
    sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } };
    sheet.pageSetup.printTitlesRow = '1:1';
    const bytes = await workbook.xlsx.writeBuffer();
    return new Blob([new Uint8Array(bytes)], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
  }

  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a3' });
  const widths = [34, 25, 39, 51, 21, 23, 25, 34, 39, 54, 25, 26];
  autoTable(doc, {
    head: [exportHeaders], body: rows, startY: 27,
    margin: { top: 27, bottom: 15, left: 12, right: 12 },
    theme: 'grid', showHead: 'everyPage', rowPageBreak: 'avoid',
    styles: { fontSize: 8, cellPadding: 2, overflow: 'linebreak', valign: 'top', lineColor: [203, 213, 225] },
    headStyles: { fillColor: [15, 118, 110], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: Object.fromEntries(widths.map((cellWidth, i) => [i, { cellWidth }])),
    didDrawPage: () => {
      doc.setFontSize(15);
      doc.text('UPC Deparo Church - Submissions', 12, 13);
      doc.setFontSize(9);
      doc.text(`${rows.length} records | Surname, then first name (A-Z)`, 12, 20);
      doc.text(`Page ${doc.getCurrentPageInfo().pageNumber}`, 12, 289);
    }
  });
  return doc.output('blob');
}
