import { Link } from 'react-router-dom';
import ClaimsTable from './ClaimsTable.jsx';
import { Card, CardHeader, EmptyState } from './ui.jsx';

export default function RecentClaims({ title, description, claims, detailPath, viewAllTo, showEmployee, actionLabel, emptyTitle, emptyDescription }) {
  return (
    <Card>
      <CardHeader
        title={title}
        description={description}
        action={
          viewAllTo && (
            <Link to={viewAllTo} className="text-sm font-medium text-indigo-600 hover:underline">
              View all
            </Link>
          )
        }
      />
      {claims.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <ClaimsTable claims={claims} detailPath={detailPath} showEmployee={showEmployee} actionLabel={actionLabel} />
      )}
    </Card>
  );
}
