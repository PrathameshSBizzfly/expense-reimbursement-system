import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../context/ToastContext.jsx';
import LoginPage from '../pages/LoginPage.jsx';
import ClaimFormPage from '../pages/employee/ClaimFormPage.jsx';

const login = vi.fn();
vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({ user: null, initializing: false, login }),
}));

const create = vi.fn();
vi.mock('../services/index.js', () => ({
  claimService: { create: (...args) => create(...args), get: vi.fn(), update: vi.fn() },
}));

beforeEach(() => {
  login.mockReset();
  create.mockReset();
});

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/manager" element={<p>Manager dashboard</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('LoginPage', () => {
  it('validates required fields before calling the API', async () => {
    renderLogin();
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(login).not.toHaveBeenCalled();
  });

  it('logs in and redirects to the dashboard for the user role', async () => {
    login.mockResolvedValue({ id: 2, role: 'MANAGER', name: 'Mark' });
    renderLogin();
    await userEvent.type(screen.getByLabelText(/email/i), 'manager1@expense.local');
    await userEvent.type(screen.getByLabelText(/password/i), 'Password@123');
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(login).toHaveBeenCalledWith('manager1@expense.local', 'Password@123');
    expect(await screen.findByText('Manager dashboard')).toBeInTheDocument();
  });

  it('shows the server error message on invalid credentials', async () => {
    login.mockRejectedValue({ response: { status: 401, data: { error: { message: 'Invalid email or password' } } } });
    renderLogin();
    await userEvent.type(screen.getByLabelText(/email/i), 'someone@expense.local');
    await userEvent.type(screen.getByLabelText(/password/i), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText('Invalid email or password')).toBeInTheDocument();
  });
});

function renderClaimForm() {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={['/employee/claims/new']}>
        <Routes>
          <Route path="/employee/claims/new" element={<ClaimFormPage />} />
          <Route path="/employee/claims/:id" element={<p>Claim detail page</p>} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );
}

describe('Submit expense form', () => {
  it('shows validation errors and does not submit invalid data', async () => {
    renderClaimForm();
    await userEvent.type(screen.getByLabelText(/amount/i), '0');
    await userEvent.click(screen.getByRole('button', { name: /submit claim/i }));
    expect(await screen.findByText('Amount must be greater than zero')).toBeInTheDocument();
    expect(screen.getByText('Date is required')).toBeInTheDocument();
    expect(screen.getByText('Category is required')).toBeInTheDocument();
    expect(screen.getByText('Description is required')).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
  });

  it('rejects an unsupported receipt type', async () => {
    renderClaimForm();
    const file = new File(['x'], 'notes.txt', { type: 'text/plain' });
    await userEvent.upload(screen.getByLabelText(/receipt/i), file, { applyAccept: false });
    expect(await screen.findByText('Receipt must be a JPG, PNG, WEBP or PDF file')).toBeInTheDocument();
  });

  it('submits valid data as multipart form data and opens the new claim', async () => {
    create.mockResolvedValue({ id: 42 });
    renderClaimForm();
    await userEvent.type(screen.getByLabelText(/amount/i), '25.50');
    await userEvent.type(screen.getByLabelText(/expense date/i), '2026-01-10');
    await userEvent.selectOptions(screen.getByLabelText(/category/i), 'MEALS');
    await userEvent.type(screen.getByLabelText(/description/i), 'Lunch with client');
    const receipt = new File(['%PDF-1.4'], 'receipt.pdf', { type: 'application/pdf' });
    await userEvent.upload(screen.getByLabelText(/receipt/i), receipt);
    await userEvent.click(screen.getByRole('button', { name: /submit claim/i }));

    await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    const body = create.mock.calls[0][0];
    expect(body).toBeInstanceOf(FormData);
    expect(body.get('amount')).toBe('25.50');
    expect(body.get('category')).toBe('MEALS');
    expect(body.get('receipt').name).toBe('receipt.pdf');
    expect(await screen.findByText('Claim detail page')).toBeInTheDocument();
  });
});
