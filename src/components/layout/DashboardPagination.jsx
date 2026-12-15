function DashboardPagination({
  page,
  pageSize,
  total,
  totalPages,
  onPage,
  onPageSizeChange,
  disabled = false,
}) {
  const firstItem = total ? (page - 1) * pageSize + 1 : 0;
  const lastItem = Math.min(page * pageSize, total);

  return (
    <nav className="portal-pagination" aria-label="Dashboard results pages">
      <label>
        Rows per page
        <select
          value={pageSize}
          onChange={(event) => onPageSizeChange(Number(event.target.value))}
          disabled={disabled}
        >
          {[10, 20, 50].map((size) => <option key={size} value={size}>{size}</option>)}
        </select>
      </label>
      <span>{firstItem}–{lastItem} of {total}</span>
      <div>
        <button type="button" onClick={() => onPage(page - 1)} disabled={disabled || page <= 1}>Previous</button>
        <span>Page {page} of {Math.max(totalPages, 1)}</span>
        <button type="button" onClick={() => onPage(page + 1)} disabled={disabled || page >= totalPages}>Next</button>
      </div>
    </nav>
  );
}

export default DashboardPagination;
