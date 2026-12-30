import * as XLSX from 'xlsx';
import httpClient from '@/lib/api/http-client';

/**
 * Spreadsheet import/export client.
 *
 * Uses the already-bundled `xlsx` package to read/write files in the browser;
 * the backend remains the authority for validation, duplicate detection,
 * school scoping and the transactional save. No new dependency either side.
 */

export type ImportType = 'students' | 'teachers' | 'opening-balances';
export type ExportType = 'students' | 'teachers' | 'attendance' | 'fees' | 'grades';

export interface RowIssue {
  rowNumber: number;
  status: 'valid' | 'invalid' | 'duplicate';
  errors: string[];
  summary: string;
}

export interface PreviewResult {
  type: ImportType;
  total: number;
  valid: number;
  invalid: number;
  duplicates: number;
  rows: RowIssue[];
}

export interface CommitResult extends PreviewResult {
  created: number;
  skipped: number;
  failedRows: RowIssue[];
}

export interface ExportResult {
  type: ExportType;
  filename: string;
  headers: string[];
  rows: (string | number | null)[][];
  total: number;
  truncated: boolean;
}

/** Template headers must match the backend header aliases exactly. */
export const TEMPLATES: Record<ImportType, { headers: string[]; example: (string | number)[] }> = {
  students: {
    headers: [
      'اسم الطالب', 'الرقم القومي', 'رقم القيد', 'تاريخ الميلاد', 'النوع',
      'الصف الدراسي', 'الفصل', 'اسم ولي الأمر', 'هاتف ولي الأمر', 'بريد ولي الأمر', 'صلة القرابة',
    ],
    example: ['أحمد محمد علي', '30101011234567', '', '2015-03-04', 'ذكر', 'الصف الأول الابتدائي', '1/أ', 'محمد علي', '01001234567', '', 'الأب'],
  },
  teachers: {
    headers: ['اسم المعلم', 'البريد الإلكتروني', 'هاتف المعلم'],
    example: ['أ. سارة خالد', 'sara@school.edu', '01001112222'],
  },
  'opening-balances': {
    headers: ['كود الطالب أو الرقم القومي أو رقم القيد', 'المبلغ المستحق', 'تاريخ الاستحقاق', 'البيان'],
    example: ['30101011234567', 2500, '2026-10-01', 'رصيد افتتاحي'],
  },
};

export function downloadTemplate(type: ImportType) {
  const { headers, example } = TEMPLATES[type];
  const sheet = XLSX.utils.aoa_to_sheet([headers, example]);
  sheet['!cols'] = headers.map(() => ({ wch: 22 }));
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, 'البيانات');
  XLSX.writeFile(book, `template-${type}.xlsx`);
}

/** Parse the first sheet of an .xlsx/.csv file into header-keyed rows. */
export async function parseSpreadsheet(file: File): Promise<Record<string, unknown>[]> {
  const buffer = await file.arrayBuffer();
  const book = XLSX.read(buffer, { type: 'array', cellDates: true });
  const sheet = book.Sheets[book.SheetNames[0]];
  if (!sheet) return [];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
    raw: true,
  });
  return rows.filter((row) =>
    Object.values(row).some((v) => v !== '' && v !== null && v !== undefined),
  );
}

export async function previewImport(type: ImportType, rows: Record<string, unknown>[]) {
  const { data } = await httpClient.post<PreviewResult>(
    `/data-transfer/import/${type}/preview`,
    { rows },
  );
  return data;
}

export async function commitImport(
  type: ImportType,
  rows: Record<string, unknown>[],
  duplicateStrategy: 'skip' | 'fail',
) {
  const { data } = await httpClient.post<CommitResult>(
    `/data-transfer/import/${type}/commit`,
    { rows, duplicateStrategy },
  );
  return data;
}

export async function fetchExport(
  type: ExportType,
  params: { classId?: string; from?: string; to?: string; overdueOnly?: boolean } = {},
) {
  const { data } = await httpClient.get<ExportResult>(`/data-transfer/export/${type}`, {
    params,
  });
  return data;
}

export function downloadExport(result: ExportResult, format: 'xlsx' | 'csv') {
  const sheet = XLSX.utils.aoa_to_sheet([result.headers, ...result.rows]);
  sheet['!cols'] = result.headers.map(() => ({ wch: 20 }));
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, 'البيانات');
  XLSX.writeFile(book, `${result.filename}.${format}`, { bookType: format });
}

export function downloadErrorRows(failedRows: RowIssue[]) {
  const sheet = XLSX.utils.aoa_to_sheet([
    ['رقم الصف في الملف', 'البيان', 'سبب المشكلة'],
    ...failedRows.map((r) => [r.rowNumber, r.summary, r.errors.join('؛ ')]),
  ]);
  sheet['!cols'] = [{ wch: 16 }, { wch: 30 }, { wch: 70 }];
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, 'الأخطاء');
  XLSX.writeFile(book, 'import-errors.xlsx');
}

/**
 * Printable statement (browser print → PDF). No PDF library is bundled, so
 * this renders a clean RTL table the user saves as PDF from the print dialog.
 */
export function printStatement(result: ExportResult, title: string) {
  const escape = (v: string | number | null) =>
    String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const head = result.headers.map((h) => `<th>${escape(h)}</th>`).join('');
  const body = result.rows
    .map((row) => `<tr>${row.map((cell) => `<td>${escape(cell)}</td>`).join('')}</tr>`)
    .join('');
  const win = window.open('', '_blank');
  if (!win) return;
  win.document.write(`<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8">
<title>${escape(title)}</title><style>
body{font-family:system-ui,sans-serif;margin:24px;color:#111}
h1{font-size:18px} table{width:100%;border-collapse:collapse;font-size:12px}
th,td{border:1px solid #ccc;padding:6px;text-align:right}
th{background:#f3f4f6} @media print{button{display:none}}
</style></head><body><h1>${escape(title)}</h1>
<p>${new Date().toLocaleDateString('ar-EG')} — ${result.rows.length}</p>
<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>
<script>window.onload=()=>window.print()</script></body></html>`);
  win.document.close();
}
