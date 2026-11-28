import { useEffect, useState } from 'react';
import { Download, ExternalLink, FileText } from 'lucide-react';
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
        <div className="flex w-full gap-2 sm:w-auto">
          {url && (
            // Phones often can't preview PDFs inline, so offer to open the file full screen.
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:flex-none"
            >
              <ExternalLink className="h-4 w-4" />
              Open
            </a>
          )}
          <Button variant="secondary" size="sm" icon={Download} loading={downloading} onClick={handleDownload} className="flex-1 sm:flex-none">
            Download
          </Button>
        </div>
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
            <iframe src={url} title="Receipt preview" className="h-[60vh] max-h-[480px] min-h-[320px] w-full" />
          ) : (
            <img src={url} alt="Receipt" className="mx-auto max-h-[60vh] object-contain sm:max-h-[480px]" />
          )}
        </div>
      )}
    </div>
  );
}
