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
  createUser.mockReset().mockResolvedValue({ id: 10 });
});

function renderForm() {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={['/admin/users/new']}>
        <Routes>
          <Route path="/admin/users/new" element={<UserFormPage />} />
          <Route path="/admin/users" element={<p>Users list</p>} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );
}

async function fillAccount() {
  await userEvent.type(await screen.findByLabelText(/full name/i), 'Ananya Singh');
  await userEvent.type(screen.getByLabelText(/work email/i), 'ananya@expense.local');
  await userEvent.type(screen.getByLabelText(/^password/i, { selector: 'input' }), 'Welcome123');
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
    await userEvent.click(screen.getByRole('button', { name: /create user/i }));
    expect(await screen.findByText('Select the manager this employee reports to')).toBeInTheDocument();
    expect(createUser).not.toHaveBeenCalled();
  });

  it('Employee: submits with the selected manager', async () => {
    renderForm();
    await fillAccount();
    await userEvent.selectOptions(screen.getByLabelText(/reports to/i, { selector: 'select' }), '3');
    await userEvent.click(screen.getByRole('button', { name: /create user/i }));
    await waitFor(() =>
      expect(createUser).toHaveBeenCalledWith({
        name: 'Ananya Singh',
        email: 'ananya@expense.local',
        password: 'Welcome123',
        role: 'EMPLOYEE',
        managerId: 3,
      }),
    );
    expect(await screen.findByText('Users list')).toBeInTheDocument();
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

    await userEvent.click(screen.getByRole('button', { name: /create user/i }));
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
    await userEvent.click(screen.getByRole('button', { name: /create user/i }));
    expect(await screen.findByText('Selected manager does not exist or is not a manager')).toBeInTheDocument();
    expect(screen.getByText('Invalid manager')).toBeInTheDocument();
  });

  it('warns when no managers exist yet', async () => {
    users.mockResolvedValue({ items: [] });
    renderForm();
    expect(await screen.findByText(/there are no managers yet/i)).toBeInTheDocument();
  });
});
