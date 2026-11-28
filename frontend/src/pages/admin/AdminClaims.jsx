import ClaimListView from '../../components/ClaimListView.jsx';
import { PageHeader } from '../../components/ui.jsx';
import { adminService } from '../../services/index.js';

export default function AdminClaims() {
  return (
    <>
      <PageHeader title="All expense claims" description="Every claim submitted across the organisation." />
      <ClaimListView
        fetcher={adminService.claims}
        searchable
        showEmployee
        showManager
        detailPath={(c) => `/admin/claims/${c.id}`}
        emptyTitle="No claims yet"
        emptyDescription="Claims submitted by employees will appear here."
      />
    </>
  );
}
