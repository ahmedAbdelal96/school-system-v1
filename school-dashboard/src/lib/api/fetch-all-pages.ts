/**
 * Fetch every page of a paginated list endpoint.
 *
 * Used for structural lists (academic years, grade levels, scoped timetable
 * entries, one class roster) where a plain select/list is fine but a silent
 * first-page cap would hide items. The page size is a transport detail, not
 * a cap: paging continues until the endpoint reports no more pages.
 */

const PAGE_SIZE = 50;

function rows<T = any>(response: any): T[] {
  const payload = response?.data ?? response;
  const list = payload?.data ?? payload;
  return Array.isArray(list) ? list : [];
}

function totalPagesOf(response: any): number | undefined {
  const payload = response?.data ?? response;
  const totalPages = payload?.meta?.totalPages ?? payload?.totalPages;
  return typeof totalPages === 'number' && totalPages > 0 ? totalPages : undefined;
}

export async function fetchAllPages<T = any>(
  fetchPage: (page: number, limit: number) => Promise<any>,
): Promise<T[]> {
  const all: T[] = [];
  let page = 1;
  // Hard guard only against a misbehaving endpoint looping forever.
  const maxPages = 1000;
  while (page <= maxPages) {
    const response = await fetchPage(page, PAGE_SIZE);
    const pageRows = rows<T>(response);
    all.push(...pageRows);
    const totalPages = totalPagesOf(response);
    if (pageRows.length === 0) break;
    if (totalPages !== undefined && page >= totalPages) break;
    if (totalPages === undefined && pageRows.length < PAGE_SIZE) break;
    page += 1;
  }
  return all;
}
