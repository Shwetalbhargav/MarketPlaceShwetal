import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../app/App';
const fetchMock = vi.fn();
const json = (body: unknown, status = 200) =>
  Promise.resolve(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
const supplier = {
  id: 's1',
  email: 'supplier@example.com',
  role: 'supplier',
  verified: true,
  accountStatus: 'active',
  onboardingComplete: true,
};
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
function restore() {
  fetchMock
    .mockImplementationOnce(() => json({ accessToken: 'token' }))
    .mockImplementationOnce(() => json({ user: supplier }));
}
describe('supplier product screens', () => {
  it('renders the deterministic empty catalog state', async () => {
    restore();
    fetchMock.mockImplementationOnce(() =>
      json({ items: [], pagination: { page: 1, total: 0, pages: 0 } }),
    );
    render(
      <MemoryRouter initialEntries={['/supplier/products']}>
        <App />
      </MemoryRouter>,
    );
    expect(
      await screen.findByRole('heading', { name: 'Your catalog is empty' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Add new product' }),
    ).toBeInTheDocument();
  });
  it('renders the saved-product success state from navigation', async () => {
    restore();
    fetchMock.mockImplementationOnce(() =>
      json({ items: [], pagination: { page: 1, total: 0, pages: 0 } }),
    );
    render(
      <MemoryRouter
        initialEntries={[
          { pathname: '/supplier/products', state: { saved: 'Heritage Silk' } },
        ]}
      >
        <App />
      </MemoryRouter>,
    );
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Product successfully published',
    );
  });
  it('renders product-only dashboard metrics', async () => {
    restore();
    fetchMock.mockImplementationOnce(() =>
      json({
        summary: {
          products: 3,
          totalStock: 42,
          availableProducts: 2,
          lowStock: 1,
        },
      }),
    );
    render(
      <MemoryRouter initialEntries={['/supplier']}>
        <App />
      </MemoryRouter>,
    );
    expect(
      await screen.findByRole('heading', {
        name: 'Supplier catalog dashboard',
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText('42')).toBeInTheDocument();
  });
  it('announces server validation errors and prevents duplicate form submits', async () => {
    restore();
    fetchMock.mockImplementationOnce(() =>
      json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Please correct the highlighted fields',
            fields: { price: 'Price must be positive' },
          },
        },
        422,
      ),
    );
    render(
      <MemoryRouter initialEntries={['/supplier/products/new']}>
        <App />
      </MemoryRouter>,
    );
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('name'), 'Test Silk');
    await user.type(screen.getByLabelText('category'), 'Silk');
    await user.type(screen.getByLabelText('fabric Type'), 'Satin');
    await user.type(
      screen.getByLabelText('Description'),
      'A sufficiently detailed premium silk product description.',
    );
    await user.type(screen.getByLabelText('Colors, comma separated'), 'Ivory');
    await user.type(screen.getByLabelText('price'), '25');
    await user.type(screen.getByLabelText('stock'), '10');
    await user.click(screen.getByRole('button', { name: 'Save product' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'price: Price must be positive',
    );
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
