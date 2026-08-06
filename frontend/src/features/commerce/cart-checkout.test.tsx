import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CartPage, CheckoutPage, OrderConfirmationPage } from './CommercePages';

const fetchMock = vi.fn();
const json = (body: unknown, status = 200) =>
  Promise.resolve(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
const line = {
  productId: '507f1f77bcf86cd799439011',
  supplierId: '507f1f77bcf86cd799439012',
  name: 'Heritage Silk',
  catalogSlug: 'heritage-silk-507f1f77bcf86cd799439011',
  unit: 'meter',
  quantity: 5,
  unitPrice: 12.35,
  subtotal: 61.75,
};
const cart = { currency: 'INR', lines: [line], subtotal: 61.75, total: 61.75 };
const order = {
  ...cart,
  _id: 'o1',
  orderNumber: 'FF-20260805-ABC12345',
  status: 'pending',
  shippingAddress: {
    recipient: 'Buyer Contact',
    line1: '10 Textile Road',
    city: 'Ahmedabad',
    state: 'Gujarat',
    postalCode: '380001',
    country: 'India',
    phone: '9000000000',
  },
  createdAt: new Date().toISOString(),
};
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  if (!globalThis.crypto.randomUUID)
    vi.spyOn(globalThis.crypto, 'randomUUID').mockReturnValue(
      '00000000-0000-4000-8000-000000000000',
    );
});

describe('Buyer cart and checkout', () => {
  it('preserves cart state after a recoverable quantity/MOQ error and supports removal', async () => {
    fetchMock
      .mockImplementationOnce(() => json({ cart }))
      .mockImplementationOnce(() =>
        json(
          {
            error: {
              code: 'MOQ_NOT_MET',
              message: 'Minimum order quantity is 5',
            },
          },
          422,
        ),
      )
      .mockImplementationOnce(() =>
        json({ cart: { ...cart, lines: [], subtotal: 0, total: 0 } }),
      );
    render(
      <MemoryRouter>
        <CartPage />
      </MemoryRouter>,
    );
    const user = userEvent.setup();
    expect(
      await screen.findByRole('link', { name: 'Heritage Silk' }),
    ).toBeInTheDocument();
    const quantity = screen.getByLabelText('Quantity (meter)');
    await user.clear(quantity);
    await user.type(quantity, '2');
    await user.click(screen.getByRole('button', { name: 'Update' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Minimum order quantity is 5',
    );
    expect(quantity).toHaveValue(2);
    await user.click(
      screen.getByRole('button', { name: 'Remove Heritage Silk' }),
    );
    expect(
      await screen.findByRole('heading', { name: 'Your cart is empty' }),
    ).toBeInTheDocument();
  });

  it('prevents duplicate checkout clicks and navigates to an accessible confirmation', async () => {
    let resolveOrder!: (response: Response) => void;
    const pending = new Promise<Response>((resolve) => {
      resolveOrder = resolve;
    });
    fetchMock.mockImplementation(
      (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith('/checkout/preview')) return json({ preview: cart });
        if (url.endsWith('/checkout/orders') && init?.method === 'POST')
          return pending;
        if (url.includes('/orders/FF-20260805-ABC12345'))
          return json({ order });
        return json({});
      },
    );
    render(
      <MemoryRouter initialEntries={['/checkout']}>
        <Routes>
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route
            path="/orders/:orderNumber/confirmed"
            element={<OrderConfirmationPage />}
          />
        </Routes>
      </MemoryRouter>,
    );
    const user = userEvent.setup();
    await screen.findByRole('heading', { name: 'Shipping address' });
    for (const [label, value] of [
      ['Recipient', 'Buyer Contact'],
      ['Address line 1', '10 Textile Road'],
      ['City', 'Ahmedabad'],
      ['State', 'Gujarat'],
      ['Postal code', '380001'],
      ['Phone', '9000000000'],
    ])
      await user.type(screen.getByLabelText(label), value);
    const button = screen.getByRole('button', { name: 'Place order' });
    await user.click(button);
    await user.click(button);
    expect(
      fetchMock.mock.calls.filter(([url]) =>
        String(url).endsWith('/checkout/orders'),
      ),
    ).toHaveLength(1);
    expect(
      screen.getByRole('button', { name: 'Placing order…' }),
    ).toBeDisabled();
    resolveOrder(await json({ order, duplicate: false }));
    expect(
      await screen.findByRole('heading', { name: 'Order confirmed' }),
    ).toBeInTheDocument();
    expect(screen.getByText(order.orderNumber)).toBeInTheDocument();
  });

  it('shows recoverable errors when confirmation is not owned by the Buyer', async () => {
    fetchMock.mockImplementation(() =>
      json(
        { error: { code: 'ORDER_NOT_FOUND', message: 'Order not found' } },
        404,
      ),
    );
    render(
      <MemoryRouter initialEntries={['/orders/FF-NOT-MINE/confirmed']}>
        <Routes>
          <Route
            path="/orders/:orderNumber/confirmed"
            element={<OrderConfirmationPage />}
          />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Order not found',
    );
    expect(
      screen.getByRole('button', { name: 'Try again' }),
    ).toBeInTheDocument();
  });
});
