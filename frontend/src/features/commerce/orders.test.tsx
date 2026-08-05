import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SupplierDashboard } from '../products/ProductPages';
import { BuyerOrdersPage, SupplierOrderDetailPage, SupplierOrdersPage } from './OrderManagementPages';

const fetchMock = vi.fn();
const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const line = { productId: 'p1', supplierId: 's1', name: 'Heritage Silk', catalogSlug: 'heritage-silk', unit: 'meter', quantity: 5, unitPrice: 20, subtotal: 100 };
const address = { recipient: 'Buyer Contact', line1: '10 Textile Road', city: 'Ahmedabad', state: 'Gujarat', postalCode: '380001', country: 'India', phone: '9000000000' };
const event = { status: 'pending', actorRole: 'buyer', occurredAt: '2026-08-05T10:00:00.000Z' };
const supplierOrder = { _id: 'o1', orderNumber: 'FF-ORDER-1', status: 'pending', version: 0, statusUpdatedAt: event.occurredAt, events: [event], currency: 'INR', lines: [line], subtotal: 100, total: 100, shippingAddress: address, createdAt: event.occurredAt, updatedAt: event.occurredAt };
beforeEach(() => { fetchMock.mockReset(); vi.stubGlobal('fetch', fetchMock); });

describe('order management screens', () => {
  it('renders intentional Buyer and Supplier empty states', async () => {
    fetchMock.mockImplementation(() => json({ items: [], pagination: { page: 1, limit: 10, total: 0, pages: 0 } }));
    const buyer = render(<MemoryRouter><BuyerOrdersPage /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'No orders found' })).toBeInTheDocument();
    buyer.unmount();
    render(<MemoryRouter><SupplierOrdersPage /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'No incoming orders' })).toBeInTheDocument();
  });

  it('advances one permitted Supplier status and displays success feedback', async () => {
    fetchMock
      .mockImplementationOnce(() => json({ order: supplierOrder }))
      .mockImplementationOnce(() => json({ order: { ...supplierOrder, status: 'accepted', version: 1, events: [event, { ...event, status: 'accepted', actorRole: 'supplier' }] } }));
    render(<MemoryRouter initialEntries={['/supplier/orders/FF-ORDER-1']}><Routes><Route path="/supplier/orders/:orderNumber" element={<SupplierOrderDetailPage />} /></Routes></MemoryRouter>);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Mark as Accepted' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Order updated successfully');
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({ method: 'PATCH' });
  });

  it('shows stale update errors and live Supplier dashboard totals', async () => {
    fetchMock
      .mockImplementationOnce(() => json({ order: supplierOrder }))
      .mockImplementationOnce(() => json({ error: { code: 'STALE_ORDER', message: 'This order was updated elsewhere. Refresh and try again.' } }, 409));
    const detail = render(<MemoryRouter initialEntries={['/supplier/orders/FF-ORDER-1']}><Routes><Route path="/supplier/orders/:orderNumber" element={<SupplierOrderDetailPage />} /></Routes></MemoryRouter>);
    await userEvent.click(await screen.findByRole('button', { name: 'Mark as Accepted' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('updated elsewhere');
    detail.unmount();
    fetchMock.mockReset();
    fetchMock.mockImplementationOnce(() => json({ summary: { products: 3, totalStock: 42, availableProducts: 2, lowStock: 1, incomingOrders: 7, activeOrders: 5, completedOrders: 2 } }));
    render(<MemoryRouter><SupplierDashboard /></MemoryRouter>);
    expect(await screen.findByText('7')).toBeInTheDocument();
    expect(screen.getByText('incoming Orders')).toBeInTheDocument();
  });
});
