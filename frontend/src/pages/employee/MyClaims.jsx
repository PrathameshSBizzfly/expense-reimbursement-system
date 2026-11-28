import { FilePlus2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import ClaimListView from '../../components/ClaimListView.jsx';
import { PageHeader } from '../../components/ui.jsx';
import { claimService } from '../../services/index.js';

const newClaimLink = (
  <Link
    to="/employee/claims/new"
    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-[var(--shadow-glow)] transition-all hover:-translate-y-px hover:from-indigo-500 hover:to-violet-500"
  >
    <FilePlus2 className="h-4 w-4" />
    Submit expense
  </Link>
);

export default function MyClaims() {
  return (
    <>
      <PageHeader title="My expense claims" description="Track the status of every claim you have submitted." action={newClaimLink} />
      <ClaimListView
        fetcher={claimService.myClaims}
        detailPath={(c) => `/employee/claims/${c.id}`}
        emptyTitle="You have not submitted any claims"
        emptyDescription="Submitted claims will appear here with their review status."
        emptyAction={newClaimLink}
      />
    </>
  );
}
