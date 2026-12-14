export async function loadAdminPages(fetchPage, isActive) {
  const items = [];
  let totalPages = 1;
  for (let page = 1; page <= totalPages && isActive(); page += 1) {
    const response = await fetchPage({ page, limit: 100 });
    items.push(...response.data);
    totalPages = response.pagination.totalPages;
  }
  return items;
}
