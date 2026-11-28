import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Paperclip, Send, X } from 'lucide-react';
import BackLink from '../../components/BackLink.jsx';
import { Button, Card, ErrorAlert, Field, Input, LoadingState, PageHeader, Select, Textarea } from '../../components/ui.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { getErrorMessage, getFieldErrors } from '../../services/api.js';
import { claimService } from '../../services/index.js';
import { CATEGORIES, todayISO } from '../../utils/format.js';

const MAX_FILE_MB = 5;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const EMPTY = { amount: '', date: '', category: '', description: '' };

function validate(form, file) {
  const errors = {};
  const amount = form.amount.trim();
  if (!amount) errors.amount = 'Amount is required';
  else if (!/^\d+(\.\d{1,2})?$/.test(amount)) errors.amount = 'Enter a valid amount with at most 2 decimal places';
  else if (Number(amount) <= 0) errors.amount = 'Amount must be greater than zero';
  else if (Number(amount) > 1_000_000) errors.amount = 'Amount cannot exceed 1,000,000';

  if (!form.date) errors.date = 'Date is required';
  else if (form.date > todayISO()) errors.date = 'Date cannot be in the future';

  if (!form.category) errors.category = 'Category is required';

  const description = form.description.trim();
  if (!description) errors.description = 'Description is required';
  else if (description.length < 3) errors.description = 'Description must be at least 3 characters';
  else if (description.length > 1000) errors.description = 'Description must be at most 1000 characters';

  if (file) {
    if (!ALLOWED_TYPES.includes(file.type)) errors.receipt = 'Receipt must be a JPG, PNG, WEBP or PDF file';
    else if (file.size > MAX_FILE_MB * 1024 * 1024) errors.receipt = `Receipt must be smaller than ${MAX_FILE_MB} MB`;
  }
  return errors;
}

/** Submit a new claim, or edit an existing claim that has not been reviewed yet. */
export default function ClaimFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();
  const fileInput = useRef(null);

  const [form, setForm] = useState(EMPTY);
  const [file, setFile] = useState(null);
  const [existingReceipt, setExistingReceipt] = useState(null);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    if (!isEdit) return;
    claimService
      .get(id)
      .then((claim) => {
        if (claim.status !== 'SUBMITTED') {
          setLoadError('This claim has already been reviewed and can no longer be edited.');
          return;
        }
        setForm({ amount: String(claim.amount), date: claim.date, category: claim.category, description: claim.description });
        setExistingReceipt(claim.hasReceipt ? claim.receiptOriginalName : null);
      })
      .catch((err) => setLoadError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  function handleFile(e) {
    const selected = e.target.files?.[0] ?? null;
    setFile(selected);
    setErrors((errs) => ({ ...errs, receipt: selected ? validate(EMPTY, selected).receipt : undefined }));
  }

  function clearFile() {
    setFile(null);
    setErrors((errs) => ({ ...errs, receipt: undefined }));
    if (fileInput.current) fileInput.current.value = '';
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const found = validate(form, file);
    setErrors(found);
    setSubmitError('');
    if (Object.keys(found).length) return;

    const body = new FormData();
    body.append('amount', form.amount.trim());
    body.append('date', form.date);
    body.append('category', form.category);
    body.append('description', form.description.trim());
    if (file) body.append('receipt', file);

    setSubmitting(true);
    try {
      const claim = isEdit ? await claimService.update(id, body) : await claimService.create(body);
      toast.success(isEdit ? 'Claim updated successfully' : 'Expense claim submitted successfully');
      navigate(`/employee/claims/${claim.id}`);
    } catch (error) {
      setErrors(getFieldErrors(error));
      setSubmitError(getErrorMessage(error, 'Could not save the claim'));
      setSubmitting(false);
    }
  }

  const backTo = isEdit ? `/employee/claims/${id}` : '/employee/claims';

  return (
    <>
      <PageHeader
        back={<BackLink to={backTo} label={isEdit ? 'Back to claim' : 'Back to my claims'} />}
        title={isEdit ? 'Edit expense claim' : 'Submit an expense'}
        description={isEdit ? 'You can edit a claim until your manager reviews it.' : 'Your claim will be sent to your manager for review.'}
      />

      {loading ? (
        <LoadingState />
      ) : loadError ? (
        <ErrorAlert message={loadError} />
      ) : (
        <Card className="max-w-3xl">
          <form onSubmit={handleSubmit} noValidate className="space-y-5 p-6">
            <ErrorAlert message={submitError} />

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <Field label="Amount" htmlFor="amount" error={errors.amount} required>
                <Input id="amount" inputMode="decimal" placeholder="0.00" value={form.amount} onChange={update('amount')} error={errors.amount} />
              </Field>
              <Field label="Expense date" htmlFor="date" error={errors.date} required>
                <Input id="date" type="date" max={todayISO()} value={form.date} onChange={update('date')} error={errors.date} />
              </Field>
            </div>

            <Field label="Category" htmlFor="category" error={errors.category} required>
              <Select id="category" value={form.category} onChange={update('category')} error={errors.category}>
                <option value="">Select a category</option>
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </Field>

            <Field
              label="Description"
              htmlFor="description"
              error={errors.description}
              hint={`${form.description.trim().length}/1000 characters`}
              required
            >
              <Textarea
                id="description"
                rows={4}
                maxLength={1000}
                placeholder="What was this expense for?"
                value={form.description}
                onChange={update('description')}
                error={errors.description}
              />
            </Field>

            <Field
              label="Receipt (optional)"
              htmlFor="receipt"
              error={errors.receipt}
              hint={`JPG, PNG, WEBP or PDF, up to ${MAX_FILE_MB} MB${existingReceipt && !file ? ` · Current: ${existingReceipt} (choose a file to replace it)` : ''}`}
            >
              <div className="flex flex-wrap items-center gap-3">
                <label
                  htmlFor="receipt"
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  <Paperclip className="h-4 w-4" />
                  {file ? 'Change file' : 'Choose file'}
                </label>
                <input
                  ref={fileInput}
                  id="receipt"
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                  className="sr-only"
                  onChange={handleFile}
                />
                {file && (
                  <span className="inline-flex items-center gap-2 rounded-md bg-indigo-50 px-2.5 py-1 text-sm text-indigo-700">
                    {file.name}
                    <button type="button" onClick={clearFile} aria-label="Remove file" className="hover:text-indigo-900">
                      <X className="h-4 w-4" />
                    </button>
                  </span>
                )}
              </div>
            </Field>

            <div className="flex justify-end gap-3 border-t border-slate-200 pt-5">
              <Button type="button" variant="secondary" onClick={() => navigate(backTo)} disabled={submitting}>
                Cancel
              </Button>
              <Button type="submit" loading={submitting} icon={Send}>
                {isEdit ? 'Save changes' : 'Submit claim'}
              </Button>
            </div>
          </form>
        </Card>
      )}
    </>
  );
}
