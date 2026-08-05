import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthValue } from '../auth/auth-context';
import { AssistantPanel } from './AssistantPanel';

const fetchMock = vi.fn();
const auth: AuthValue = { user: { id: 'b1', email: 'buyer@test.dev', role: 'buyer', verified: true, accountStatus: 'active', onboardingComplete: true }, loading: false, login: vi.fn(), logout: vi.fn(), markOnboardingComplete: vi.fn() };
const renderPanel = () => render(<AuthContext.Provider value={auth}><MemoryRouter><AssistantPanel /></MemoryRouter></AuthContext.Provider>);
beforeEach(() => { sessionStorage.clear(); fetchMock.mockReset(); vi.stubGlobal('fetch', fetchMock); });

describe('marketplace assistant', () => {
  it('shows grounded cited cards, progress, normal filters, and clear behavior', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(new Response(JSON.stringify({ answer: 'I found one current catalog match.', fallback: false, normalSearchLink: '/marketplace?q=linen', products: [{ id: 'p1', name: 'Grounded Linen', category: 'Linen', fabricType: 'Shirting', description: 'Breathable', colors: ['Ivory'], specifications: { gsm: '120' }, price: 420, unit: 'meter', moq: 5, stock: 20, catalogSlug: 'grounded-linen-p1', link: '/fabrics/grounded-linen-p1' }] }), { status: 200, headers: { 'Content-Type': 'application/json' } })));
    renderPanel(); const user = userEvent.setup(); await user.click(screen.getByRole('button', { name: 'Ask FabricFlow AI' })); await user.click(screen.getByRole('button', { name: 'Find breathable linen under ₹500' })); await user.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByRole('link', { name: /Grounded Linen/ })).toHaveAttribute('href', '/fabrics/grounded-linen-p1');
    expect(screen.getByRole('link', { name: 'Use normal marketplace filters' })).toHaveAttribute('href', '/marketplace?q=linen');
    await user.click(screen.getByRole('button', { name: 'Clear conversation' }));
    expect(screen.getByText('What are you sourcing today?')).toBeInTheDocument();
  });

  it('keeps text chat usable through provider outage and hides unsupported voice controls', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(new Response(JSON.stringify({ error: { code: 'AI_RATE_LIMIT', message: 'Assistant unavailable. Use normal filters.' } }), { status: 429, headers: { 'Content-Type': 'application/json' } })));
    renderPanel(); const user = userEvent.setup(); await user.click(screen.getByRole('button', { name: 'Ask FabricFlow AI' }));
    expect(screen.queryByRole('button', { name: 'Start voice input' })).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Ask about marketplace products'), 'Find cotton'); await user.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('normal filters');
    expect(screen.getByRole('link', { name: 'Continue with normal search' })).toHaveAttribute('href', '/marketplace');
  });

  it('starts supported voice input only after explicit action and preserves text fallback on denial', async () => {
    const start = vi.fn();
    class DeniedRecognition {
      lang = '';
      onresult = null;
      onerror: (() => void) | null = null;
      onend = null;
      start() { start(); this.onerror?.(); }
      stop() {}
    }
    Object.assign(window, { SpeechRecognition: DeniedRecognition });
    renderPanel(); const user = userEvent.setup();
    expect(start).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Ask FabricFlow AI' }));
    await user.click(screen.getByRole('button', { name: 'Start voice input' }));
    expect(start).toHaveBeenCalledOnce();
    expect(await screen.findByRole('alert')).toHaveTextContent('continue typing');
    expect(screen.getByLabelText('Ask about marketplace products')).toBeEnabled();
    Reflect.deleteProperty(window, 'SpeechRecognition');
  });
});
