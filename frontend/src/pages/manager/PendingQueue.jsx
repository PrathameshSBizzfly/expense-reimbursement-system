import ClaimListView from '../../components/ClaimListView.jsx';
import { PageHeader } from '../../components/ui.jsx';
import { managerService } from '../../services/index.js';

export default function PendingQueue() {
  return (
    <>
      <PageHeader title="Pending review queue" description="Claims from your team that need a decision." />
      <ClaimListView
        fetcher={managerService.claims}
        fixedStatus="SUBMITTED"
        searchable
        showEmployee
        actionLabel="Review"
        detailPath={(c) => `/manager/claims/${c.id}`}
        emptyTitle="No pending claims"
        emptyDescription="New claims from your team will appear here."
      />
    </>
  );
}
