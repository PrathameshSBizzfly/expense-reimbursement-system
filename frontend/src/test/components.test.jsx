import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import ProtectedRoute from '../components/ProtectedRoute.jsx';
import StatCards from '../components/StatCards.jsx';
import ClaimsTable from '../components/ClaimsTable.jsx';
import { StatusBadge } from '../components/ui.jsx';

const authState = { user: null, initializing: false };
vi.mock('../context/AuthContext.jsx', () => ({ useAuth: () => authState }));

describe('StatusBadge', () => {
  it.each([
    ['SUBMITTED', 'Submitted'],
    ['APPROVED', 'Approved'],
    ['REJECTED', 'Rejected'],
  ])('renders %s as "%s"', (status, label) => {
    render(<StatusBadge status={status} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });
});

describe('StatCards', () => {
  it('shows the four summary values', () => {
    render(
      <StatCards
        summary={{ totalClaims: 3, totalSubmittedAmount: 150.5, totalApprovedAmount: 40, pendingAmount: 100, pendingCount: 2, approvedCount: 1, rejectedCount: 7 }}
      />,
    );
    expect(screen.getByText('Total submitted')).toBeInTheDocument();
    expect(screen.getByText(/150\.50/)).toBeInTheDocument();
    expect(screen.getByText(/40\.00/)).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
  });
});

describe('ClaimsTable', () => {
  it('renders claim rows with id, category, status and a view link', () => {
    const claims = [
      { id: 12, category: 'MEALS', amount: 20, date: '2026-01-05', status: 'APPROVED', createdAt: '2026-01-06T10:00:00Z', employee: { name: 'Eric' }, hasReceipt: true },
    ];
    const { container } = render(
      <MemoryRouter>
        <ClaimsTable claims={claims} detailPath={(c) => `/employee/claims/${c.id}`} showEmployee />
      </MemoryRouter>,
    );
    // Desktop table
    const table = within(container.querySelector('table'));
    expect(table.getByText('EXP-00012')).toBeInTheDocument();
    expect(table.getByText('Meals')).toBeInTheDocument();
    expect(table.getByText('Eric')).toBeInTheDocument();
    expect(table.getByText('Approved')).toBeInTheDocument();
    expect(table.getByRole('link', { name: /view/i })).toHaveAttribute('href', '/employee/claims/12');
  });

  it('renders a tappable card per claim for phones', () => {
    const claims = [
      { id: 7, category: 'TRAVEL', amount: 1500, date: '2026-02-01', status: 'SUBMITTED', createdAt: '2026-02-02T10:00:00Z', employee: { name: 'Rahul Verma' }, manager: { name: 'Priya Sharma' } },
    ];
    const { container } = render(
      <MemoryRouter>
        <ClaimsTable claims={claims} detailPath={(c) => `/manager/claims/${c.id}`} showEmployee showManager actionLabel="Review" />
      </MemoryRouter>,
    );
    const cards = container.querySelector('ul');
    expect(cards).toHaveClass('lg:hidden');
    const card = within(cards).getByRole('link', { name: 'Review EXP-00007' });
    expect(card).toHaveAttribute('href', '/manager/claims/7');
    expect(card).toHaveTextContent('Rahul Verma');
    expect(card).toHaveTextContent('Priya Sharma');
    expect(card).toHaveTextContent('Travel');
    expect(card).toHaveTextContent('Submitted');
    expect(card).toHaveTextContent('₹1,500.00');
    expect(container.querySelector('table').parentElement).toHaveClass('hidden', 'lg:block');
  });
});

function renderProtected(path, roles) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<p>Login page</p>} />
        <Route path="/employee" element={<p>Employee home</p>} />
        <Route element={<ProtectedRoute roles={roles} />}>
          <Route path="/admin" element={<p>Admin area</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe('ProtectedRoute', () => {
  it('redirects anonymous users to the login page', () => {
    authState.user = null;
    renderProtected('/admin', ['ADMIN']);
    expect(screen.getByText('Login page')).toBeInTheDocument();
  });

  it('redirects users with the wrong role to their own dashboard', () => {
    authState.user = { id: 1, role: 'EMPLOYEE', name: 'E' };
    renderProtected('/admin', ['ADMIN']);
    expect(screen.getByText('Employee home')).toBeInTheDocument();
  });

  it('renders the page for an allowed role', () => {
    authState.user = { id: 1, role: 'ADMIN', name: 'A' };
    renderProtected('/admin', ['ADMIN']);
    expect(screen.getByText('Admin area')).toBeInTheDocument();
  });
});
