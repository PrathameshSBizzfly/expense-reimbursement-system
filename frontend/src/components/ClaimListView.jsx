import { useCallback, useState } from 'react';
import { useApi } from '../hooks/useApi.js';
import ClaimsTable from './ClaimsTable.jsx';
import FilterBar from './FilterBar.jsx';
import { Card, EmptyState, ErrorAlert, LoadingState, Pagination } from './ui.jsx';

const PAGE_SIZE = 10;

/**
 * A paginated, filterable list of claims. `fetcher(params)` loads one page from
 * the API (the server decides which claims the current user may see).
 */
export default function ClaimListView({
  fetcher,
  detailPath,
  fixedStatus,
  showEmployee,
  showManager,
  searchable = false,
  actionLabel,
  emptyTitle = 'No claims found',
  emptyDescription,
  emptyAction,
}) {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');

  const effectiveStatus = fixedStatus ?? status;
  const { data, loading, error, canRetry, reload } = useApi(
    () => fetcher({ page, pageSize: PAGE_SIZE, status: effectiveStatus || undefined, search: search || undefined }),
    [page, effectiveStatus, search],
  );

  const changeStatus = (value) => {
    setStatus(value);
    setPage(1);
  };
  const changeSearch = useCallback((value) => {
    setSearch(value);
    setPage(1);
  }, []);

  const isFiltered = Boolean(status || search);

  return (
    <Card>
      {(!fixedStatus || searchable) && (
        <div className="flex flex-wrap items-center justify-end gap-3 border-b border-slate-200 px-5 py-3">
          <FilterBar
            status={status}
            onStatusChange={changeStatus}
            showStatus={!fixedStatus}
            search={search}
            onSearchChange={searchable ? changeSearch : undefined}
            searchPlaceholder="Search employee or description"
          />
        </div>
      )}

      {loading && !data ? (
        <LoadingState label="Loading claims…" />
      ) : error ? (
        <div className="p-5">
          <ErrorAlert message={error} onRetry={canRetry ? reload : undefined} />
        </div>
      ) : data.items.length === 0 ? (
        <EmptyState
          title={isFiltered ? 'No claims match your filters' : emptyTitle}
          description={isFiltered ? 'Try a different status or search term.' : emptyDescription}
          action={isFiltered ? undefined : emptyAction}
        />
      ) : (
        <div className={loading ? 'opacity-60 transition-opacity' : ''}>
          <ClaimsTable
            claims={data.items}
            detailPath={detailPath}
            showEmployee={showEmployee}
            showManager={showManager}
            actionLabel={actionLabel}
          />
          <Pagination pagination={data.pagination} onPageChange={setPage} />
        </div>
      )}
    </Card>
  );
}
