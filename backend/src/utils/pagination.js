export function getPaging({ page = 1, pageSize = 10 }) {
  return { skip: (page - 1) * pageSize, take: pageSize };
}

export function buildPagination({ page, pageSize, total }) {
  return { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}
