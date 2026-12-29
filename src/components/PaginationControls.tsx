interface PaginationControlsProps {
  page: number
  pageSize: number
  itemCount: number
  loading?: boolean
  onPageChange: (nextPage: number) => void
}

function PaginationControls({
  page,
  pageSize,
  itemCount,
  loading = false,
  onPageChange,
}: PaginationControlsProps) {
  const hasPrevious = page > 0
  const hasNext = itemCount >= pageSize

  if (!hasPrevious && !hasNext) {
    return null
  }

  return (
    <nav
      aria-label="Pagination"
      className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-4 text-sm"
    >
      <span className="text-xs text-slate-500">Page {page + 1}</span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={!hasPrevious || loading}
          onClick={() => onPageChange(Math.max(0, page - 1))}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={!hasNext || loading}
          onClick={() => onPageChange(page + 1)}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Next
        </button>
      </div>
    </nav>
  )
}

export default PaginationControls
