import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { inputClass } from '../auth/AuthLayout';
import { useAuth } from '../auth/auth-context';
import { commerceApi } from '../commerce/commerce.api';
import { marketplaceApi, optimizedImageUrl } from './marketplace.api';
import type {
  CatalogFacets,
  CatalogProduct,
  CatalogResponse,
} from './marketplace.types';

function CatalogImage({
  product,
  className = '',
}: {
  product: CatalogProduct;
  className?: string;
}) {
  const image = [...product.images].sort(
    (a, b) => Number(b.primary) - Number(a.primary) || a.order - b.order,
  )[0];
  return image ? (
    <img
      alt={image.altText}
      className={className}
      decoding="async"
      height={image.height}
      loading="lazy"
      src={optimizedImageUrl(image.secureUrl, 720)}
      width={image.width}
    />
  ) : (
    <div
      aria-label={`${product.name} image unavailable`}
      className={`${className} grid place-items-center bg-forest/5 text-forest/60`}
      role="img"
    >
      Fabric image coming soon
    </div>
  );
}
function ProductCard({ product }: { product: CatalogProduct }) {
  return (
    <article className="min-w-0 overflow-hidden border border-forest/10 bg-white">
      <Link to={`/fabrics/${product.catalogSlug}`}>
        <CatalogImage
          className="aspect-[4/3] w-full object-cover"
          product={product}
        />
        <div className="p-5">
          <p className="text-xs font-semibold uppercase tracking-widest text-terracotta">
            {product.category} · {product.fabricType}
          </p>
          <h2 className="mt-2 font-display text-2xl text-forest">
            {product.name}
          </h2>
          <p className="mt-2 font-semibold">
            ₹{product.price}/{product.unit}
          </p>
          <p className="mt-1 text-sm text-ink/65">
            MOQ {product.moq} · {product.stock} available
          </p>
        </div>
      </Link>
    </article>
  );
}
function SkeletonGrid() {
  return (
    <div
      aria-label="Loading marketplace"
      className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
      role="status"
    >
      {Array.from({ length: 6 }, (_, i) => (
        <div className="animate-pulse border bg-white" key={i}>
          <div className="aspect-[4/3] bg-forest/10" />
          <div className="space-y-3 p-5">
            <div className="h-3 w-1/3 bg-forest/10" />
            <div className="h-7 w-3/4 bg-forest/10" />
            <div className="h-4 w-1/2 bg-forest/10" />
          </div>
        </div>
      ))}
    </div>
  );
}
function Retry({ message, retry }: { message: string; retry: () => void }) {
  return (
    <section
      className="border border-red-200 bg-red-50 p-6 text-center"
      role="alert"
    >
      <p>{message}</p>
      <button className="mt-3 font-semibold underline" onClick={retry}>
        Try again
      </button>
    </section>
  );
}

export function MarketplaceLandingPage() {
  const [products, setProducts] = useState<CatalogProduct[] | null>(null);
  const [facets, setFacets] = useState<CatalogFacets | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    setError('');
    Promise.all([marketplaceApi.featured(), marketplaceApi.facets()])
      .then(([featured, values]) => {
        setProducts(featured.items);
        setFacets(values.facets);
      })
      .catch((caught: Error) => setError(caught.message));
  }, []);
  useEffect(() => load(), [load]);
  return (
    <main id="main-content">
      <section className="bg-forest px-4 py-16 text-white sm:py-24">
        <div className="mx-auto max-w-content">
          <p className="uppercase tracking-[0.2em] text-sage">
            Curated textile sourcing
          </p>
          <h1 className="mt-4 max-w-3xl font-display text-4xl sm:text-6xl">
            Source better fabrics, from verified suppliers.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-white/75">
            Discover professional textiles with transparent specifications,
            minimums, and live availability.
          </p>
          <Link
            className="mt-8 inline-block bg-white px-6 py-3 font-semibold text-forest"
            to="/marketplace"
          >
            Explore marketplace
          </Link>
        </div>
      </section>
      <section className="mx-auto max-w-content px-4 py-14 sm:px-6">
        <h2 className="font-display text-3xl text-forest">Browse categories</h2>
        <div className="mt-6 flex flex-wrap gap-3">
          {facets?.categories.map((facet) => (
            <Link
              className="border border-forest/20 bg-white px-5 py-3"
              key={facet._id}
              to={`/marketplace?category=${encodeURIComponent(facet._id)}`}
            >
              {facet._id} <span className="text-ink/50">{facet.count}</span>
            </Link>
          ))}
        </div>
      </section>
      <section className="mx-auto max-w-content px-4 pb-16 sm:px-6">
        <div className="mb-6 flex items-end justify-between">
          <h2 className="font-display text-3xl text-forest">
            Featured fabrics
          </h2>
          <Link
            className="font-semibold text-forest underline"
            to="/marketplace"
          >
            View all
          </Link>
        </div>
        {error ? (
          <Retry message={error} retry={load} />
        ) : products === null ? (
          <SkeletonGrid />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

export function MarketplacePage() {
  const [params, setParams] = useSearchParams();
  const [draft, setDraft] = useState(params.get('q') ?? '');
  const [result, setResult] = useState<CatalogResponse | null>(null);
  const [facets, setFacets] = useState<CatalogFacets | null>(null);
  const [error, setError] = useState('');
  const queryKey = params.toString();
  useEffect(
    () => setDraft(new URLSearchParams(queryKey).get('q') ?? ''),
    [queryKey],
  );
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const currentParams = new URLSearchParams(queryKey);
      const current = currentParams.get('q') ?? '';
      if (draft === current) return;
      const next = new URLSearchParams(currentParams);
      if (draft) next.set('q', draft);
      else next.delete('q');
      next.delete('page');
      setParams(next);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [draft, queryKey, setParams]);
  const load = useCallback(() => {
    const controller = new AbortController();
    setResult(null);
    setError('');
    marketplaceApi
      .search(new URLSearchParams(queryKey), controller.signal)
      .then(setResult)
      .catch((caught: Error) => {
        if (caught.name !== 'AbortError') setError(caught.message);
      });
    return () => controller.abort();
  }, [queryKey]);
  useEffect(() => load(), [load]);
  useEffect(() => {
    const controller = new AbortController();
    marketplaceApi
      .facets(controller.signal)
      .then((r) => setFacets(r.facets))
      .catch(() => undefined);
    return () => controller.abort();
  }, []);
  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next);
  };
  const page = Number(params.get('page') ?? 1);
  return (
    <main
      className="mx-auto w-full max-w-content px-4 py-10 sm:px-6"
      id="main-content"
    >
      <header>
        <p className="uppercase tracking-widest text-terracotta">
          The textile archive
        </p>
        <h1 className="font-display text-4xl text-forest sm:text-5xl">
          Marketplace
        </h1>
        <p className="mt-3 text-ink/65">
          Search live, in-stock fabrics from active Suppliers.
        </p>
      </header>
      <div className="mt-8 grid min-w-0 gap-8 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside aria-label="Catalog filters" className="space-y-4">
          <label className="block font-semibold">
            Search
            <input
              className={inputClass}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Silk, cotton, canvas…"
              type="search"
              value={draft}
            />
          </label>
          {(
            [
              ['category', 'Category', facets?.categories],
              ['fabric', 'Fabric type', facets?.fabrics],
              ['color', 'Color', facets?.colors],
            ] as const
          ).map(([key, label, values]) => (
            <label className="block font-semibold" key={key}>
              {label}
              <select
                className={inputClass}
                onChange={(e) => update(key, e.target.value)}
                value={params.get(key) ?? ''}
              >
                <option value="">All</option>
                {values?.map((value) => (
                  <option key={value._id} value={value._id}>
                    {value._id} ({value.count})
                  </option>
                ))}
              </select>
            </label>
          ))}
          <div className="grid grid-cols-2 gap-2">
            <label className="text-sm font-semibold">
              Min price
              <input
                className={inputClass}
                min="0"
                onChange={(e) => update('minPrice', e.target.value)}
                type="number"
                value={params.get('minPrice') ?? ''}
              />
            </label>
            <label className="text-sm font-semibold">
              Max price
              <input
                className={inputClass}
                min="0"
                onChange={(e) => update('maxPrice', e.target.value)}
                type="number"
                value={params.get('maxPrice') ?? ''}
              />
            </label>
          </div>
          <button
            className="font-semibold underline"
            onClick={() => {
              setDraft('');
              setParams({});
            }}
          >
            Clear filters
          </button>
        </aside>
        <section className="min-w-0">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p aria-live="polite">
              {result
                ? `${result.pagination.total} fabrics`
                : 'Loading fabrics'}
            </p>
            <label className="font-semibold">
              Sort{' '}
              <select
                className="ml-2 border bg-white p-2"
                onChange={(e) => update('sort', e.target.value)}
                value={params.get('sort') ?? 'featured'}
              >
                <option value="featured">Featured</option>
                <option value="newest">Newest</option>
                <option value="price-asc">Price: low to high</option>
                <option value="price-desc">Price: high to low</option>
                <option value="name">Name</option>
              </select>
            </label>
          </div>
          {error ? (
            <Retry message={error} retry={() => load()} />
          ) : result === null ? (
            <SkeletonGrid />
          ) : result.items.length === 0 ? (
            <section className="border border-dashed p-12 text-center">
              <h2 className="font-display text-3xl text-forest">
                No fabrics found
              </h2>
              <p className="mt-3">
                Try removing a filter or searching for another textile.
              </p>
              <button
                className="mt-5 bg-forest px-5 py-3 font-semibold text-white"
                onClick={() => {
                  setDraft('');
                  setParams({});
                }}
              >
                Clear all filters
              </button>
            </section>
          ) : (
            <div className="grid min-w-0 gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {result.items.map((product) => (
                <ProductCard key={product._id} product={product} />
              ))}
            </div>
          )}
          {result && result.pagination.pages > 1 && (
            <nav
              aria-label="Marketplace pages"
              className="mt-8 flex items-center justify-center gap-5"
            >
              <button
                disabled={page <= 1}
                onClick={() => update('page', String(page - 1))}
              >
                Previous
              </button>
              <span>
                Page {page} of {result.pagination.pages}
              </span>
              <button
                disabled={page >= result.pagination.pages}
                onClick={() => update('page', String(page + 1))}
              >
                Next
              </button>
            </nav>
          )}
        </section>
      </div>
    </main>
  );
}

export function ProductDetailPage() {
  const { slug = '' } = useParams();
  const [product, setProduct] = useState<CatalogProduct | null>(null);
  const [related, setRelated] = useState<CatalogProduct[]>([]);
  const [selected, setSelected] = useState(0);
  const [error, setError] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [cartStatus, setCartStatus] = useState('');
  const [adding, setAdding] = useState(false);
  const { user } = useAuth();
  const load = useCallback(() => {
    const controller = new AbortController();
    setError('');
    Promise.all([
      marketplaceApi.detail(slug, controller.signal),
      marketplaceApi.related(slug, controller.signal),
    ])
      .then(([detail, suggestions]) => {
        setProduct(detail.product);
        setQuantity(detail.product.moq);
        setRelated(suggestions.items);
      })
      .catch((caught: Error) => {
        if (caught.name !== 'AbortError') setError(caught.message);
      });
    return () => controller.abort();
  }, [slug]);
  useEffect(() => load(), [load]);
  if (error)
    return (
      <main className="mx-auto max-w-content px-4 py-16" id="main-content">
        <Retry message={error} retry={() => load()} />
      </main>
    );
  if (!product)
    return (
      <main className="mx-auto max-w-content px-4 py-16" id="main-content">
        <SkeletonGrid />
      </main>
    );
  const images = [...product.images].sort((a, b) => a.order - b.order);
  const image = images[selected];
  return (
    <main
      className="mx-auto w-full max-w-content px-4 py-10 sm:px-6"
      id="main-content"
    >
      <Link className="text-sm font-semibold underline" to="/marketplace">
        Back to marketplace
      </Link>
      <div className="mt-6 grid min-w-0 gap-10 lg:grid-cols-2">
        <section>
          {image ? (
            <img
              alt={image.altText}
              className="aspect-square w-full bg-white object-cover"
              height={image.height}
              src={optimizedImageUrl(image.secureUrl, 1000)}
              width={image.width}
            />
          ) : (
            <CatalogImage className="aspect-square w-full" product={product} />
          )}
          <div className="mt-3 grid grid-cols-4 gap-3">
            {images.map((item, index) => (
              <button
                aria-label={`View image ${index + 1}`}
                aria-pressed={selected === index}
                className="border-2 aria-pressed:border-forest"
                key={`${item.secureUrl}-${index}`}
                onClick={() => setSelected(index)}
              >
                <img
                  alt=""
                  className="aspect-square w-full object-cover"
                  height={item.height}
                  loading="lazy"
                  src={optimizedImageUrl(item.secureUrl, 240)}
                  width={item.width}
                />
              </button>
            ))}
          </div>
        </section>
        <section>
          <p className="uppercase tracking-widest text-terracotta">
            {product.category} · {product.fabricType}
          </p>
          <h1 className="mt-3 font-display text-4xl text-forest sm:text-5xl">
            {product.name}
          </h1>
          <p className="mt-5 text-2xl font-semibold">
            ₹{product.price}/{product.unit}
          </p>
          <p className="mt-2 text-ink/65">
            Minimum order {product.moq} · {product.stock} currently available
          </p>
          <p className="mt-7 leading-7">{product.description}</p>
          <h2 className="mt-8 font-display text-2xl text-forest">
            Specifications
          </h2>
          <dl className="mt-3 divide-y border-y">
            {Object.entries(product.specifications).map(([key, value]) => (
              <div className="grid grid-cols-2 py-3" key={key}>
                <dt className="capitalize text-ink/60">{key}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <h2 className="mt-8 font-display text-2xl text-forest">
            Available colors
          </h2>
          <p className="mt-2">{product.colors.join(', ')}</p>
          {user?.role === 'buyer' ? (
            <div className="mt-8">
              <label className="font-semibold">
                Quantity ({product.unit})
                <input
                  className={`${inputClass} w-40`}
                  min={product.moq}
                  max={product.stock}
                  onChange={(event) => setQuantity(Number(event.target.value))}
                  step="1"
                  type="number"
                  value={quantity}
                />
              </label>
              <button
                className="mt-3 w-full bg-forest px-5 py-3 font-semibold text-white disabled:opacity-60"
                disabled={adding}
                onClick={async () => {
                  setAdding(true);
                  setCartStatus('');
                  try {
                    await commerceApi.add(product._id, quantity);
                    setCartStatus(`${product.name} added to cart.`);
                  } catch (caught) {
                    setCartStatus(
                      caught instanceof Error
                        ? caught.message
                        : 'Could not add to cart',
                    );
                  } finally {
                    setAdding(false);
                  }
                }}
              >
                {adding ? 'Adding…' : 'Add to cart'}
              </button>
              <p aria-live="polite" className="mt-2 text-sm">
                {cartStatus}
              </p>
            </div>
          ) : user?.role === 'supplier' ? (
            <p className="mt-8 border p-4">
              Buyer access is required to add products to a cart.
            </p>
          ) : (
            <Link
              className="mt-8 block border border-forest px-5 py-3 text-center font-semibold text-forest"
              to="/sign-in"
            >
              Sign in as a Buyer to add to cart
            </Link>
          )}
        </section>
      </div>
      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="font-display text-3xl text-forest">Related fabrics</h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((item) => (
              <ProductCard key={item._id} product={item} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
