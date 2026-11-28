import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AcceptInvitationPage from '../pages/AcceptInvitationPage.jsx';

const validate = vi.fn();
const accept = vi.fn();
vi.mock('../services/index.js', () => ({
  invitationService: { validate: (...a) => validate(...a), accept: (...a) => accept(...a) },
}));

const TOKEN = 'abcDEF123_-abcDEF123_-abcDEF123_-abcDEF123x';

beforeEach(() => {
  validate.mockReset().mockResolvedValue({ name: 'Ananya Singh', email: 'ananya@expense.local', role: 'EMPLOYEE', expiresAt: '2026-11-29T10:00:00Z' });
  accept.mockReset().mockResolvedValue({ email: 'ananya@expense.local', message: 'Your account has been activated.' });
});

function LoginStub() {
  const { state } = useLocation();
  return <p>Login page for {state?.activatedEmail}</p>;
}

function renderPage(search = `?token=${TOKEN}`) {
  return render(
    <MemoryRouter initialEntries={[`/accept-invitation${search}`]}>
      <Routes>
        <Route path="/accept-invitation" element={<AcceptInvitationPage />} />
        <Route path="/login" element={<LoginStub />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('Accept Invitation page', () => {
  it('validates the token and shows who is being activated', async () => {
    renderPage();
    expect(await screen.findByText('Welcome, Ananya!')).toBeInTheDocument();
    expect(screen.getByText('ananya@expense.local')).toBeInTheDocument();
    expect(screen.getByText('Employee')).toBeInTheDocument();
    expect(validate).toHaveBeenCalledWith(TOKEN);
  });

  it('shows password requirements and validates matching passwords', async () => {
    renderPage();
    await userEvent.type(await screen.findByLabelText(/new password/i), 'abc');
    expect(screen.getByLabelText('Password requirements')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /activate account/i }));
    expect(await screen.findByText('Password does not meet the requirements')).toBeInTheDocument();

    await userEvent.clear(screen.getByLabelText(/new password/i));
    await userEvent.type(screen.getByLabelText(/new password/i), 'GoodPass123');
    await userEvent.type(screen.getByLabelText(/confirm password/i), 'GoodPass124');
    await userEvent.click(screen.getByRole('button', { name: /activate account/i }));
    expect(await screen.findByText('Passwords do not match')).toBeInTheDocument();
    expect(accept).not.toHaveBeenCalled();
  });

  it('activates the account, shows success and links to sign in', async () => {
    renderPage();
    await userEvent.type(await screen.findByLabelText(/new password/i), 'GoodPass123');
    await userEvent.type(screen.getByLabelText(/confirm password/i), 'GoodPass123');
    await userEvent.click(screen.getByRole('button', { name: /activate account/i }));

    expect(accept).toHaveBeenCalledWith({ token: TOKEN, password: 'GoodPass123', confirmPassword: 'GoodPass123' });
    expect(await screen.findByText('Your account is active')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Go to sign in' }));
    expect(await screen.findByText('Login page for ananya@expense.local')).toBeInTheDocument();
  });

  it('shows the server error for an expired or used invitation', async () => {
    validate.mockRejectedValue({ response: { status: 400, data: { error: { message: 'This invitation has expired. Please ask your administrator to resend it.' } } } });
    renderPage();
    expect(await screen.findByText('Invitation unavailable')).toBeInTheDocument();
    expect(screen.getByText(/has expired/)).toBeInTheDocument();
  });

  it('handles a missing token without calling the API', async () => {
    renderPage('');
    expect(await screen.findByText(/link is incomplete/)).toBeInTheDocument();
    await waitFor(() => expect(validate).not.toHaveBeenCalled());
  });
});
