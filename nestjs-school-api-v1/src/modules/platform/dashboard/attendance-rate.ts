/** Share the same percentage and empty-data semantics across executive views. */
export function attendanceRate(present: number, marked: number): number | null {
  return marked > 0 ? Number(((present / marked) * 100).toFixed(1)) : null;
}
