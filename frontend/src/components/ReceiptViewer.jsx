import { useEffect, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { getErrorMessage } from '../services/api.js';
import { claimService } from '../services/index.js';
import { useToast } from '../context/ToastContext.jsx';
import { Button, ErrorAlert, Spinner } from './ui.jsx';

/**
 * Loads the receipt through the authenticated API (the server checks access)
 * and shows an inline preview for images/PDFs plus a download button.
 */
export default function ReceiptViewer({ claim }) {
  const toast = useToast();
  const [url, setUrl] = useState(null);
  const [loading, setLoading] = useState(claim.hasReceipt);
  const [error, setError] = useState(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!claim.hasReceipt) return undefined;
    let objectUrl;
    let active = true;
    setLoading(true);
    claimService
      .receipt(claim.id)
      .then((res) => {
        objectUrl = URL.createObjectURL(res.data);
        if (active) setUrl(objectUrl);
      })
      .catch((err) => active && setError(getErrorMessage(err, 'Could not load the receipt')))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [claim.id, claim.hasReceipt, claim.updatedAt]);

  async function handleDownload() {
    setDownloading(true);
    try {
      const res = await claimService.receipt(claim.id, true);
      const href = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = href;
      a.download = claim.receiptOriginalName || `receipt-${claim.id}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(href);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not download the receipt'));
    } finally {
      setDownloading(false);
    }
  }

  if (!claim.hasReceipt) {
    return <p className="text-sm text-slate-500">No receipt was uploaded for this claim.</p>;
  }

  const isPdf = claim.receiptMimeType === 'application/pdf';

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="inline-flex min-w-0 items-center gap-2 text-sm text-slate-700">
          <FileText className="h-4 w-4 shrink-0 text-slate-400" />
          <span className="truncate">{claim.receiptOriginalName}</span>
        </span>
        <Button variant="secondary" size="sm" icon={Download} loading={downloading} onClick={handleDownload}>
          Download
        </Button>
      </div>
      {loading && (
        <div className="flex h-40 items-center justify-center rounded-lg bg-slate-50">
          <Spinner />
        </div>
      )}
      <ErrorAlert message={error} />
      {url && !loading && (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
          {isPdf ? (
            <iframe src={url} title="Receipt preview" className="h-[480px] w-full" />
          ) : (
            <img src={url} alt="Receipt" className="mx-auto max-h-[480px] object-contain" />
          )}
        </div>
      )}
    </div>
  );
}
