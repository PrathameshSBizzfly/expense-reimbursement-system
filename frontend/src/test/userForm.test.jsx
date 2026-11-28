import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../context/ToastContext.jsx';
import UserFormPage from '../pages/admin/UserFormPage.jsx';

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({ user: { id: 1, role: 'ADMIN', name: 'Rajesh Kumar' } }),
}));

const users = vi.fn();
const createUser = vi.fn();
vi.mock('../services/index.js', () => ({
  adminService: {
    users: (...a) => users(...a),
    createUser: (...a) => createUser(...a),
    user: vi.fn(),
    updateUser: vi.fn(),
  },
}));

const MANAGERS = [
  { id: 2, name: 'Priya Sharma', email: 'manager1@expense.local', role: 'MANAGER', _count: { employees: 2 } },
  { id: 3, name: 'Amit Patel', email: 'manager2@expense.local', role: 'MANAGER', _count: { employees: 1 } },
];

beforeEach(() => {
  users.mockReset().mockResolvedValue({ items: MANAGERS });
  createUser.mockReset().mockResolvedValue({ user: { id: 10 }, email: { sent: true }, message: 'Account created and invitation sent.' });
});

function renderForm() {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={['/admin/users/new']}>
        <Routes>
          <Route path="/admin/users/new" element={<UserFormPage />} />
          <Route path="/admin/users" element={<p>Users list</p>} />
          <Route path="/admin/invitations" element={<p>Invitations list</p>} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );
}

async function fillAccount() {
  await userEvent.type(await screen.findByLabelText(/full name/i), 'Ananya Singh');
  await userEvent.type(screen.getByLabelText(/work email/i), 'ananya@expense.local');
}

describe('Add user form – manager assignment', () => {
  it('only requests users with the Manager role for the dropdown', async () => {
    renderForm();
    await screen.findByLabelText(/reports to/i, { selector: 'select' });
    expect(users).toHaveBeenCalledWith({ role: 'MANAGER', pageSize: 100 });
    const options = screen.getAllByRole('option').map((o) => o.textContent);
    expect(options).toEqual(['Select a manager…', 'Priya Sharma · 2 in team', 'Amit Patel · 1 in team']);
  });

  it('Employee: manager is mandatory', async () => {
    renderForm();
    await fillAccount();
    await userEvent.click(screen.getByRole('button', { name: /create account & send invitation/i }));
    expect(await screen.findByText('Select the manager this employee reports to')).toBeInTheDocument();
    expect(createUser).not.toHaveBeenCalled();
  });

  it('Employee: submits with the selected manager', async () => {
    renderForm();
    await fillAccount();
    await userEvent.selectOptions(screen.getByLabelText(/reports to/i, { selector: 'select' }), '3');
    await userEvent.click(screen.getByRole('button', { name: /create account & send invitation/i }));
    await waitFor(() =>
      expect(createUser).toHaveBeenCalledWith({
        name: 'Ananya Singh',
        email: 'ananya@expense.local',
        role: 'EMPLOYEE',
        managerId: 3,
      }),
    );
    expect(await screen.findByText('Invitations list')).toBeInTheDocument();
  });

  it.each([
    ['Manager', 'MANAGER', /managers do not report to another manager/i],
    ['Admin', 'ADMIN', /admins are not part of the approval chain/i],
  ])('%s: hides the manager field and sends managerId null', async (label, role, notice) => {
    renderForm();
    await fillAccount();
    await userEvent.selectOptions(screen.getByLabelText(/reports to/i, { selector: 'select' }), '2'); // picked first, then role changes
    await userEvent.click(screen.getByRole('radio', { name: new RegExp(label) }));

    expect(screen.queryByLabelText(/reports to/i, { selector: 'select' })).not.toBeInTheDocument();
    expect(screen.getByText(notice)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /create account & send invitation/i }));
    await waitFor(() => expect(createUser).toHaveBeenCalledWith(expect.objectContaining({ role, managerId: null })));
  });

  it('shows the server validation message for the manager field', async () => {
    createUser.mockRejectedValue({
      response: {
        status: 400,
        data: { error: { message: 'Selected manager does not exist or is not a manager', details: [{ field: 'managerId', message: 'Invalid manager' }] } },
      },
    });
    renderForm();
    await fillAccount();
    await userEvent.selectOptions(screen.getByLabelText(/reports to/i, { selector: 'select' }), '2');
    await userEvent.click(screen.getByRole('button', { name: /create account & send invitation/i }));
    expect(await screen.findByText('Selected manager does not exist or is not a manager')).toBeInTheDocument();
    expect(screen.getByText('Invalid manager')).toBeInTheDocument();
  });

  it('has no password field: the user sets it from the invitation', async () => {
    renderForm();
    await screen.findByLabelText(/full name/i);
    expect(screen.queryByLabelText(/password/i, { selector: 'input' })).not.toBeInTheDocument();
    expect(screen.getByText(/invitation email/i)).toBeInTheDocument();
  });

  it('tells the admin honestly when the invitation email failed', async () => {
    createUser.mockResolvedValue({
      user: { id: 11 },
      email: { sent: false, reason: 'Could not connect to the email server' },
      message: 'Account created, but the invitation email could not be sent: Could not connect to the email server. You can resend it from Invitations.',
    });
    renderForm();
    await fillAccount();
    await userEvent.selectOptions(screen.getByLabelText(/reports to/i, { selector: 'select' }), '2');
    await userEvent.click(screen.getByRole('button', { name: /create account & send invitation/i }));
    expect(await screen.findByText(/invitation email could not be sent/i)).toBeInTheDocument();
    expect(screen.queryByText(/invitation sent to/i)).not.toBeInTheDocument();
  });

  it('warns when no managers exist yet', async () => {
    users.mockResolvedValue({ items: [] });
    renderForm();
    expect(await screen.findByText(/there are no managers yet/i)).toBeInTheDocument();
  });
});
