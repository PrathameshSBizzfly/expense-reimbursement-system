import { ArrowRight, Receipt } from 'lucide-react';
import { Link } from 'react-router-dom';
import ClaimsTable from './ClaimsTable.jsx';
import { Card, CardHeader, EmptyState } from './ui.jsx';

export default function RecentClaims({ title, description, claims, detailPath, viewAllTo, showEmployee, actionLabel, emptyTitle, emptyDescription }) {
  return (
    <Card className="h-full overflow-hidden">
      <CardHeader
        icon={Receipt}
        title={title}
        description={description}
        action={
          viewAllTo && (
            <Link
              to={viewAllTo}
              className="group inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-indigo-600 transition-colors hover:bg-indigo-50"
            >
              View all
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          )
        }
      />
      {claims.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <ClaimsTable claims={claims} detailPath={detailPath} showEmployee={showEmployee} actionLabel={actionLabel} compact />
      )}
    </Card>
  );
}
