import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MarketplacePage, ProductDetailPage } from './MarketplacePages';
import { AuthContext } from '../auth/auth-context';

const fetchMock = vi.fn();
const json = (body: unknown, status = 200) =>
  Promise.resolve(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
const product = {
  _id: 'p1',
  catalogSlug: 'heritage-silk-507f1f77bcf86cd799439011',
  name: 'Heritage Silk',
  category: 'Silk',
  fabricType: 'Satin',
  description:
    'A complete professional silk description for garment production.',
  colors: ['Ivory'],
  specifications: { composition: '100% Silk' },
  price: 40,
  unit: 'meter',
  moq: 5,
  stock: 30,
  images: [
    {
      secureUrl: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
      altText: 'Ivory heritage silk drape',
      width: 800,
      height: 800,
      primary: true,
      order: 0,
    },
  ],
};
const facets = {
  facets: {
    categories: [{ _id: 'Silk', count: 1 }],
    fabrics: [{ _id: 'Satin', count: 1 }],
    colors: [{ _id: 'Ivory', count: 1 }],
    price: { min: 40, max: 40 },
  },
};
function LocationProbe() {
  const location = useLocation();
  return (
    <output aria-label="Current URL">
      {location.pathname + location.search}
    </output>
  );
}
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

describe('marketplace discovery', () => {
  it('hydrates combined filters from the URL and keeps changes shareable', async () => {
    fetchMock.mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/facets')) return json(facets);
      return json({
        items: [product],
        pagination: { page: 2, limit: 12, total: 13, pages: 2 },
      });
    });
    render(
      <MemoryRouter
        initialEntries={['/marketplace?q=heritage&category=Silk&page=2']}
      >
        <MarketplacePage />
        <LocationProbe />
      </MemoryRouter>,
    );
    expect(
      await screen.findByRole('heading', { name: 'Heritage Silk' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Search')).toHaveValue('heritage');
    expect(screen.getByLabelText('Category')).toHaveValue('Silk');
    expect(
      fetchMock.mock.calls.some(
        ([url]) =>
          String(url).includes('q=heritage') && String(url).includes('page=2'),
      ),
    ).toBe(true);
    await userEvent.selectOptions(screen.getByLabelText('Sort'), 'price-asc');
    expect(screen.getByLabelText('Current URL')).toHaveTextContent(
      'sort=price-asc',
    );
    expect(screen.getByLabelText('Current URL')).not.toHaveTextContent(
      'page=2',
    );
  });

  it('renders the empty recovery state and clears all filters', async () => {
    fetchMock.mockImplementation((input: RequestInfo | URL) =>
      String(input).includes('/facets')
        ? json(facets)
        : json({
            items: [],
            pagination: { page: 1, limit: 12, total: 0, pages: 0 },
          }),
    );
    render(
      <MemoryRouter initialEntries={['/marketplace?q=unobtainium']}>
        <MarketplacePage />
        <LocationProbe />
      </MemoryRouter>,
    );
    expect(
      await screen.findByRole('heading', { name: 'No fabrics found' }),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'Clear all filters' }),
    );
    await waitFor(() =>
      expect(screen.getByLabelText('Current URL')).toHaveTextContent(
        '/marketplace',
      ),
    );
    expect(screen.getByLabelText('Current URL')).not.toHaveTextContent('?');
  });

  it('renders product details, optimized gallery images, and related discovery', async () => {
    fetchMock.mockImplementation((input: RequestInfo | URL) =>
      String(input).endsWith('/related')
        ? json({ items: [{ ...product, _id: 'p2', name: 'Related Silk' }] })
        : json({ product }),
    );
    render(
      <MemoryRouter initialEntries={[`/fabrics/${product.catalogSlug}`]}>
        <Routes>
          <Route
            path="/fabrics/:slug"
            element={
              <AuthContext.Provider
                value={{
                  user: null,
                  loading: false,
                  login: vi.fn(),
                  logout: vi.fn(),
                  markOnboardingComplete: vi.fn(),
                }}
              >
                <ProductDetailPage />
              </AuthContext.Provider>
            }
          />
        </Routes>
      </MemoryRouter>,
    );
    expect(
      await screen.findByRole('heading', { name: 'Heritage Silk' }),
    ).toBeInTheDocument();
    const [hero] = screen.getAllByAltText('Ivory heritage silk drape');
    expect(hero).toHaveAttribute('width', '800');
    expect(hero).toHaveAttribute(
      'src',
      expect.stringContaining('f_auto,q_auto'),
    );
    expect(
      screen.getByRole('heading', { name: 'Related Silk' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Sign in as a Buyer to add to cart' }),
    ).toHaveAttribute('href', '/sign-in');
  });
});
