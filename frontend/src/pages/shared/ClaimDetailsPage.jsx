import { Pencil } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import BackLink from '../../components/BackLink.jsx';
import ClaimDetails from '../../components/ClaimDetails.jsx';
import { ErrorAlert, LoadingState, PageHeader } from '../../components/ui.jsx';
import { useApi } from '../../hooks/useApi.js';
import { claimService } from '../../services/index.js';

/** Claim details for employees (own claims) and admins (any claim). */
export default function ClaimDetailsPage({ backTo, canEdit = false }) {
  const { id } = useParams();
  const { data: claim, loading, error, canRetry, reload } = useApi(() => claimService.get(id), [id]);

  const editable = canEdit && claim?.status === 'SUBMITTED';

  return (
    <>
      <PageHeader
        back={<BackLink to={backTo} label="Back to claims" />}
        title="Claim details"
        action={
          editable && (
            <Link
              to={`/employee/claims/${id}/edit`}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 ring-inset transition-colors hover:bg-slate-50"
            >
              <Pencil className="h-4 w-4" />
              Edit claim
            </Link>
          )
        }
      />
      {loading && !claim ? (
        <LoadingState label="Loading claim…" />
      ) : error ? (
        <ErrorAlert message={error} onRetry={canRetry ? reload : undefined} />
      ) : (
        <>
          {canEdit && !editable && (
            <p className="mb-4 rounded-lg bg-slate-100 px-4 py-3 text-sm text-slate-600">
              This claim has been reviewed and can no longer be edited.
            </p>
          )}
          <ClaimDetails claim={claim} />
        </>
      )}
    </>
  );
}
