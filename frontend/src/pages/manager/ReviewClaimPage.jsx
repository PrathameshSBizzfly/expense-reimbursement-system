import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, XCircle } from 'lucide-react';
import BackLink from '../../components/BackLink.jsx';
import ClaimDetails from '../../components/ClaimDetails.jsx';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import { Button, Card, CardHeader, ErrorAlert, Field, LoadingState, PageHeader, Textarea } from '../../components/ui.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useApi } from '../../hooks/useApi.js';
import { getErrorMessage } from '../../services/api.js';
import { managerService } from '../../services/index.js';
import { formatCurrency } from '../../utils/format.js';

function ReviewPanel({ claim, onReviewed }) {
  const toast = useToast();
  const [note, setNote] = useState('');
  const [pending, setPending] = useState(null); // 'approve' | 'reject'
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    setSaving(true);
    setError('');
    try {
      const action = pending === 'approve' ? managerService.approve : managerService.reject;
      const updated = await action(claim.id, note.trim() || undefined);
      toast.success(pending === 'approve' ? 'Claim approved' : 'Claim rejected');
      setPending(null);
      onReviewed(updated);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save your decision'));
      setPending(null);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader title="Your decision" description="Approve or reject this claim." />
      <div className="space-y-4 p-5">
        <ErrorAlert message={error} />
        <Field label="Review note (optional)" htmlFor="note" hint={`${note.length}/500 characters`}>
          <Textarea
            id="note"
            rows={4}
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Add context for the employee…"
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Button variant="success" icon={CheckCircle2} onClick={() => setPending('approve')} disabled={saving}>
            Approve
          </Button>
          <Button variant="danger" icon={XCircle} onClick={() => setPending('reject')} disabled={saving}>
            Reject
          </Button>
        </div>
      </div>
      <ConfirmDialog
        open={Boolean(pending)}
        title={pending === 'approve' ? 'Approve this claim?' : 'Reject this claim?'}
        message={`${claim.employee.name}'s claim for ${formatCurrency(claim.amount)} will be ${
          pending === 'approve' ? 'approved' : 'rejected'
        }. This decision cannot be changed.`}
        confirmLabel={pending === 'approve' ? 'Approve' : 'Reject'}
        variant={pending === 'approve' ? 'success' : 'danger'}
        loading={saving}
        onConfirm={submit}
        onCancel={() => setPending(null)}
      />
    </Card>
  );
}

export default function ReviewClaimPage() {
  const { id } = useParams();
  const { data, loading, error, canRetry, reload } = useApi(() => managerService.claim(id), [id]);
  const [reviewed, setReviewed] = useState(null);
  const claim = reviewed?.id === Number(id) ? reviewed : data;

  return (
    <>
      <PageHeader back={<BackLink to="/manager/queue" label="Back to review queue" />} title="Review claim" />
      {loading && !claim ? (
        <LoadingState label="Loading claim…" />
      ) : error ? (
        <ErrorAlert message={error} onRetry={canRetry ? reload : undefined} />
      ) : (
        <ClaimDetails
          claim={claim}
          sidebar={claim.status === 'SUBMITTED' && <ReviewPanel claim={claim} onReviewed={setReviewed} />}
        />
      )}
    </>
  );
}
