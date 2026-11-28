import ClaimListView from '../../components/ClaimListView.jsx';
import { PageHeader } from '../../components/ui.jsx';
import { managerService } from '../../services/index.js';

export default function ReviewHistory() {
  return (
    <>
      <PageHeader title="Review history" description="Claims you have approved or rejected." />
      <ClaimListView
        fetcher={managerService.history}
        searchable
        showEmployee
        detailPath={(c) => `/manager/claims/${c.id}`}
        emptyTitle="No reviews yet"
        emptyDescription="Claims you approve or reject will be listed here."
      />
    </>
  );
}
