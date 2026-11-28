import { AlertTriangle, Bell, CheckCircle2, FilePlus2, FileText, PencilLine, UserCheck, UserPlus, XCircle } from 'lucide-react';

/** Icon + colour per notification type (subtle tints, consistent with status badges). */
export const NOTIFICATION_STYLES = {
  CLAIM_APPROVED: { icon: CheckCircle2, tint: 'bg-emerald-50 text-emerald-600', dot: 'bg-emerald-500' },
  CLAIM_REJECTED: { icon: XCircle, tint: 'bg-red-50 text-red-600', dot: 'bg-red-500' },
  CLAIM_SUBMITTED: { icon: FileText, tint: 'bg-blue-50 text-blue-600', dot: 'bg-blue-500' },
  NEW_CLAIM_TO_REVIEW: { icon: FilePlus2, tint: 'bg-blue-50 text-blue-600', dot: 'bg-blue-500' },
  CLAIM_STATUS_UPDATED: { icon: PencilLine, tint: 'bg-blue-50 text-blue-600', dot: 'bg-blue-500' },
  EMPLOYEE_ASSIGNED: { icon: UserPlus, tint: 'bg-indigo-50 text-indigo-600', dot: 'bg-indigo-500' },
  ACCOUNT_ACTIVATED: { icon: UserCheck, tint: 'bg-emerald-50 text-emerald-600', dot: 'bg-emerald-500' },
  USER_ACTIVATED: { icon: UserCheck, tint: 'bg-emerald-50 text-emerald-600', dot: 'bg-emerald-500' },
  SYSTEM_WARNING: { icon: AlertTriangle, tint: 'bg-amber-50 text-amber-600', dot: 'bg-amber-500' },
};

export const notificationStyle = (type) =>
  NOTIFICATION_STYLES[type] ?? { icon: Bell, tint: 'bg-slate-100 text-slate-600', dot: 'bg-slate-400' };

/** "just now", "5 min ago", "3 h ago", "2 d ago", then a date. */
export function timeAgo(value, now = Date.now()) {
  const seconds = Math.max(0, Math.round((now - new Date(value).getTime()) / 1000));
  if (seconds < 45) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} d ago`;
  return new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}
