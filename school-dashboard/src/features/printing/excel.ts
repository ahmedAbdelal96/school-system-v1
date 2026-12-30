'use client';

/**
 * One Excel export for every printable document: title row, optional
 * context lines, header row, data rows, RTL workbook for Arabic.
 * Callers pass exactly the data on their screen — nothing invented.
 */

export type ExcelCell = string | number | null | undefined;

export interface ExcelSheetData {
  /** Sheet tab name (truncated to Excel's 31-char limit). */
  name: string;
  title?: string;
  contextLines?: string[];
  headers: string[];
  rows: ExcelCell[][];
  /** Optional totals row appended after the data. */
  footerRow?: ExcelCell[];
}

function safeFileName(name: string): string {
  return name.replace(/[\\/:*?"<>|]/g, '-').trim() || 'export';
}

export async function exportSheetsToExcel(
  filename: string,
  sheets: ExcelSheetData[],
  rtl: boolean,
): Promise<void> {
  const XLSX = await import('xlsx');
  const book = XLSX.utils.book_new();
  book.Workbook = { Views: [{ RTL: rtl }] };

  for (const sheetData of sheets) {
    const aoa: ExcelCell[][] = [];
    if (sheetData.title) aoa.push([sheetData.title]);
    for (const line of sheetData.contextLines ?? []) {
      if (line) aoa.push([line]);
    }
    if (aoa.length > 0) aoa.push([]);
    aoa.push(sheetData.headers);
    aoa.push(...sheetData.rows);
    if (sheetData.footerRow) aoa.push(sheetData.footerRow);

    const sheet = XLSX.utils.aoa_to_sheet(aoa);
    const colCount = Math.max(
      sheetData.headers.length,
      ...sheetData.rows.map((row) => row.length),
      1,
    );
    sheet['!cols'] = Array.from({ length: colCount }, (_, index) => {
      const headerLength = String(sheetData.headers[index] ?? '').length;
      const longestCell = sheetData.rows.reduce(
        (max, row) => Math.max(max, String(row[index] ?? '').length),
        0,
      );
      return { wch: Math.min(42, Math.max(12, headerLength + 2, longestCell + 2)) };
    });
    const titleRows = aoa.length - sheetData.rows.length - 1 - (sheetData.footerRow ? 1 : 0);
    if (sheetData.title && colCount > 1) {
      sheet['!merges'] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: colCount - 1 } },
      ];
    }
    void titleRows;
    XLSX.utils.book_append_sheet(
      book,
      sheet,
      safeFileName(sheetData.name).slice(0, 31) || 'sheet',
    );
  }

  XLSX.writeFile(book, `${safeFileName(filename)}.xlsx`);
}
