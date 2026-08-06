import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { NotFoundPage, SystemSignals } from './SystemPages';

describe('system recovery states', () => {
  it('gives an unknown route clear recovery actions', () => {
    render(<MemoryRouter><NotFoundPage /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'This page is not in the archive' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse marketplace' })).toHaveAttribute('href', '/marketplace');
  });

  it('announces connectivity loss and removes the notice after recovery', () => {
    render(<MemoryRouter initialEntries={['/marketplace']}><SystemSignals /></MemoryRouter>);
    act(() => window.dispatchEvent(new Event('offline')));
    expect(screen.getByText(/You are offline\. Some actions are unavailable/)).toBeInTheDocument();
    act(() => window.dispatchEvent(new Event('online')));
    expect(screen.queryByText(/You are offline\. Some actions are unavailable/)).not.toBeInTheDocument();
  });
});
