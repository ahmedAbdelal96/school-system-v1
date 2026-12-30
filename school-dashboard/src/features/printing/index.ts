/**
 * Unified printing layer: one identity, one ReportShell, one
 * PrintButton ("طباعة / PDF" with preview), one Excel export.
 * Every printable screen in the system goes through here.
 */
export {
  PrintButton,
  ExcelButton,
  type PaperSize,
  type PrintOrientation,
  type PrintButtonProps,
  type PrintDocumentProps,
} from './components/PrintButton';
export {
  ReportShell,
  PrintTable,
  type OverviewItem,
  type ReportShellProps,
} from './components/ReportShell';
export {
  usePrintIdentity,
  printIdentityQueryKey,
  type PrintIdentitySource,
  type ResolvedPrintIdentity,
} from './usePrintIdentity';
export {
  exportSheetsToExcel,
  type ExcelCell,
  type ExcelSheetData,
} from './excel';
