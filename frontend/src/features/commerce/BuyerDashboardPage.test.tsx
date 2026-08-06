import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { profileApi } from '../profiles/profile.api';
import { commerceApi } from './commerce.api';
import { BuyerDashboardPage } from './BuyerDashboardPage';

vi.mock('../profiles/profile.api', () => ({ profileApi: { me: vi.fn() } }));
vi.mock('./commerce.api', () => ({ commerceApi: { buyerOrders: vi.fn() } }));

const currentOrder = {
  _id: 'order-1', orderNumber: 'FF-DEMO-B1-01', status: 'preparing', currency: 'INR', lines: [{ productId: 'p1', supplierId: 's1', name: 'Cotton Canvas', catalogSlug: 'cotton-canvas-p1', unit: 'meter', quantity: 20, unitPrice: 180, subtotal: 3600 }], subtotal: 3600, total: 3600,
  shippingAddress: { recipient: 'Buyer', line1: 'Road', city: 'Mumbai', state: 'Maharashtra', postalCode: '400001', country: 'India', phone: '9999999999' }, fulfillments: [], createdAt: '2026-08-05T10:00:00.000Z', updatedAt: '2026-08-05T10:00:00.000Z',
};

describe('BuyerDashboardPage', () => {
  it('shows profile, order summaries, and trackable current status', async () => {
    vi.mocked(profileApi.me).mockResolvedValue({ role: 'buyer', profile: { businessType: 'Fashion studio' } });
    vi.mocked(commerceApi.buyerOrders)
      .mockResolvedValueOnce({ items: [currentOrder] as never[], pagination: { page: 1, limit: 4, total: 1, pages: 1 } })
      .mockResolvedValueOnce({ items: [], pagination: { page: 1, limit: 1, total: 2, pages: 2 } });
    render(<MemoryRouter><BuyerDashboardPage /></MemoryRouter>);
    expect(await screen.findByText('Fashion studio')).toBeInTheDocument();
    expect(screen.getByText('Preparing')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Track order' })).toHaveAttribute('href', '/orders/FF-DEMO-B1-01');
    expect(screen.getByText('2')).toBeInTheDocument();
  });
});
