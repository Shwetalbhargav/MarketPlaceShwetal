import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../app/App';

const fetchMock = vi.fn();
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

describe('auth screens and guards', () => {
  it('clears the password and announces invalid login errors', async () => {
    fetchMock
      .mockResolvedValueOnce(new Response('{}', { status: 401 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              code: 'INVALID_CREDENTIALS',
              message: 'Email or password is incorrect',
            },
          }),
          { status: 401, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    render(
      <MemoryRouter initialEntries={['/sign-in']}>
        <App />
      </MemoryRouter>,
    );
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Email'), 'buyer@example.com');
    const password = screen.getByLabelText('Password');
    await user.type(password, 'WrongPassword1');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Email or password is incorrect',
    );
    expect(password).toHaveValue('');
  });

  it('routes an expired anonymous session back to sign in', async () => {
    fetchMock.mockResolvedValue(new Response('{}', { status: 401 }));
    render(
      <MemoryRouter initialEntries={['/buyer']}>
        <App />
      </MemoryRouter>,
    );
    expect(
      await screen.findByRole('heading', { name: 'Sign in to FabricFlow' }),
    ).toBeInTheDocument();
  });

  it('shows deterministic role denial for a mismatched authenticated user', async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ accessToken: 'token' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            user: {
              id: '1',
              email: 'supplier@example.com',
              role: 'supplier',
              verified: true,
              accountStatus: 'active',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    render(
      <MemoryRouter initialEntries={['/buyer']}>
        <App />
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { name: /workspace is not available/i }),
      ).toBeInTheDocument(),
    );
  });

  it('shows Buyer role navigation, profile settings, dashboard, and logout', async () => {
    fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/auth/refresh')) return Promise.resolve(new Response(JSON.stringify({ accessToken: 'token' }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
      if (url.endsWith('/auth/me')) return Promise.resolve(new Response(JSON.stringify({ user: { id: 'buyer-1', email: 'buyer@example.com', role: 'buyer', verified: true, accountStatus: 'active', onboardingComplete: true } }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
      if (url.endsWith('/profiles/me')) return Promise.resolve(new Response(JSON.stringify({ role: 'buyer', profile: { businessType: 'Fashion studio' } }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
      if (url.includes('/orders?view=')) return Promise.resolve(new Response(JSON.stringify({ items: [], pagination: { page: 1, limit: 10, total: 0, pages: 0 } }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
      if (url.endsWith('/cart')) return Promise.resolve(new Response(JSON.stringify({ cart: { lines: [], subtotal: 0, total: 0 } }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
      if (url.endsWith('/auth/logout') && init?.method === 'POST') return Promise.resolve(new Response(null, { status: 204 }));
      return Promise.resolve(new Response('{}', { status: 404 }));
    });
    render(<MemoryRouter initialEntries={['/buyer']}><App /></MemoryRouter>);
    expect(await screen.findByText(/buyer account/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/buyer');
    expect(screen.getByRole('link', { name: 'Profile settings' })).toHaveAttribute('href', '/profile');
    await userEvent.setup().click(screen.getByRole('button', { name: 'Log out' }));
    expect(await screen.findByRole('heading', { name: 'Sign in to FabricFlow' })).toBeInTheDocument();
  });
});
