export interface PaginationQuery {
  page: number;
  limit: number;
  search?: string;
}

export function parsePagination(query: Record<string, unknown>): PaginationQuery {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  const search = typeof query.search === 'string' && query.search.trim() ? query.search.trim() : undefined;
  return { page, limit, search };
}
