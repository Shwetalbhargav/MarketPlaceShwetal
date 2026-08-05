import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import type * as React from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ApiError } from '../auth/api';
import { buttonClass, ErrorMessage, inputClass } from '../auth/AuthLayout';
import { productApi, uploadImages } from './product.api';
import type { Product, ProductInput } from './product.types';
import { commerceApi } from '../commerce/commerce.api';
const blank: ProductInput = {
  name: '',
  category: '',
  fabricType: '',
  description: '',
  colors: [],
  specifications: { composition: 'Natural fiber' },
  price: 0,
  unit: 'meter',
  moq: 1,
  stock: 0,
  available: true,
};
const msg = (error: unknown) =>
  error instanceof ApiError
    ? error.message
    : error instanceof Error
      ? error.message
      : 'Request failed';
export function SupplierDashboard() {
  const [data, setData] = useState<{
    products: number;
    totalStock: number;
    availableProducts: number;
    lowStock: number;
    incomingOrders: number;
    activeOrders: number;
    completedOrders: number;
  } | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    setError('');
    commerceApi
      .supplierDashboard()
      .then((r) => setData(r.summary))
      .catch((e) => setError(msg(e)));
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  return (
    <Shell
      title="Supplier catalog dashboard"
      action={
        <Link
          className={buttonClass + ' block w-auto'}
          to="/supplier/products/new"
        >
          Add product
        </Link>
      }
    >
      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !data ? (
        <p>Loading catalog metrics…</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Object.entries(data).map(([key, value]) => (
            <article className="rounded-xl border bg-white p-6" key={key}>
              <p className="capitalize text-ink/60">
                {key.replace(/([A-Z])/g, ' $1')}
              </p>
              <strong className="font-display text-4xl text-forest">
                {value}
              </strong>
            </article>
          ))}
        </div>
      )}
      <div className="mt-8 flex gap-5">
        <Link to="/supplier/products">Products</Link>
        <Link to="/supplier/inventory">Inventory</Link>
        <Link to="/supplier/orders">Incoming orders</Link>
      </div>
    </Shell>
  );
}
function Shell({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <main
      id="main-content"
      className="mx-auto w-full max-w-content flex-1 px-4 py-10 sm:px-6"
    >
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-4xl text-forest">{title}</h1>
        {action}
      </div>
      {children}
    </main>
  );
}
function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <section
      className="rounded-xl border border-red-200 bg-red-50 p-5"
      role="alert"
    >
      <p>{message}</p>
      <button
        className="mt-3 font-semibold underline"
        onClick={onRetry}
        type="button"
      >
        Try again
      </button>
    </section>
  );
}
export function ProductManagementPage() {
  const [items, setItems] = useState<Product[] | null>(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [sortBy, setSortBy] = useState('updatedAt');
  const [error, setError] = useState('');
  const location = useLocation();
  const saved = (location.state as { saved?: string } | null)?.saved;
  const load = useCallback(() => {
    setItems(null);
    setError('');
    productApi
      .list({ page, sortBy })
      .then((r) => {
        setItems(r.items);
        setPages(Math.max(1, r.pagination.pages));
      })
      .catch((e) => setError(msg(e)));
  }, [page, sortBy]);
  useEffect(() => {
    load();
  }, [load]);
  async function remove(id: string) {
    await productApi.remove(id);
    await load();
  }
  return (
    <Shell
      title="Product management"
      action={
        <Link
          className={buttonClass + ' block w-auto'}
          to="/supplier/products/new"
        >
          Add new product
        </Link>
      }
    >
      {saved && (
        <section
          className="mb-5 rounded-xl border border-green-200 bg-green-50 p-5"
          role="status"
        >
          <h2 className="font-display text-2xl">
            Product successfully published
          </h2>
          <p>{saved} is saved in your catalog.</p>
          <Link className="font-semibold underline" to="/supplier/products/new">
            Add another product
          </Link>
        </section>
      )}
      <label className="mb-5 block max-w-xs font-semibold">
        Sort products
        <select
          className={inputClass}
          value={sortBy}
          onChange={(e) => {
            setPage(1);
            setSortBy(e.target.value);
          }}
        >
          <option value="updatedAt">Recently updated</option>
          <option value="name">Name</option>
          <option value="price">Price</option>
          <option value="stock">Stock</option>
        </select>
      </label>
      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : items === null ? (
        <p>Loading products…</p>
      ) : items.length === 0 ? (
        <section className="rounded-xl border border-dashed p-10 text-center">
          <h2 className="font-display text-2xl">Your catalog is empty</h2>
          <p>Add your first fabric product.</p>
        </section>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {items.map((p) => (
            <article className="rounded-xl border bg-white p-5" key={p._id}>
              {p.images[0] && (
                <img
                  className="mb-4 h-40 w-full rounded object-cover"
                  src={p.images[0].secureUrl}
                  alt={p.images[0].altText}
                />
              )}
              <h2 className="font-display text-2xl">{p.name}</h2>
              <p>
                ₹{p.price}/{p.unit} · Stock {p.stock}
              </p>
              <div className="mt-4 flex gap-4">
                <Link to={`/supplier/products/${p._id}/edit`}>Edit</Link>
                <button onClick={() => remove(p._id)}>Delete</button>
              </div>
            </article>
          ))}
        </div>
      )}
      {items && pages > 1 && (
        <nav
          aria-label="Catalog pages"
          className="mt-6 flex items-center justify-center gap-4"
        >
          <button disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
            Previous
          </button>
          <span>
            Page {page} of {pages}
          </span>
          <button
            disabled={page === pages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </button>
        </nav>
      )}
    </Shell>
  );
}
export function InventoryPage() {
  const [items, setItems] = useState<Product[] | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    setError('');
    productApi
      .list()
      .then((r) => setItems(r.items))
      .catch((e) => setError(msg(e)));
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  async function adjust(p: Product, n: number) {
    try {
      const r = await productApi.inventory(p._id, n);
      setItems(
        (all) => all?.map((x) => (x._id === p._id ? r.product : x)) ?? null,
      );
    } catch (e) {
      setError(msg(e));
    }
  }
  async function toggle(p: Product) {
    const r = await productApi.availability(p._id, !p.available);
    setItems(
      (all) => all?.map((x) => (x._id === p._id ? r.product : x)) ?? null,
    );
  }
  return (
    <Shell title="Inventory management">
      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : items === null ? (
        <p>Loading inventory…</p>
      ) : items.length === 0 ? (
        <p>No products to inventory yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px]">
            <thead>
              <tr>
                <th>Product</th>
                <th>Stock</th>
                <th>Availability</th>
                <th>Adjust</th>
              </tr>
            </thead>
            <tbody>
              {items.map((p) => (
                <tr className="border-t" key={p._id}>
                  <td className="p-3">{p.name}</td>
                  <td>{p.stock}</td>
                  <td>
                    <button onClick={() => toggle(p)}>
                      {p.available ? 'Available' : 'Hidden'}
                    </button>
                  </td>
                  <td>
                    <button
                      aria-label={`Decrease ${p.name} stock`}
                      onClick={() => adjust(p, -1)}
                    >
                      −
                    </button>{' '}
                    <button
                      aria-label={`Increase ${p.name} stock`}
                      onClick={() => adjust(p, 1)}
                    >
                      +
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Shell>
  );
}
export function ProductFormPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const [form, setForm] = useState<ProductInput>(blank);
  const [files, setFiles] = useState<File[]>([]);
  const [existing, setExisting] = useState<Product | null>(null);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (id)
      productApi.get(id).then((r) => {
        setForm(r.product);
        setExisting(r.product);
      });
  }, [id]);
  const previews = useMemo(
    () => files.map((file) => ({ file, url: URL.createObjectURL(file) })),
    [files],
  );
  useEffect(
    () => () => previews.forEach((p) => URL.revokeObjectURL(p.url)),
    [previews],
  );
  const change = (key: keyof ProductInput, value: unknown) =>
    setForm({ ...form, [key]: value });
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      let p = id
        ? (await productApi.update(id, form)).product
        : (await productApi.create(form)).product;
      if (files.length)
        p = await uploadImages(p._id, files, `${p.name} fabric`, setProgress);
      nav('/supplier/products', { state: { saved: p.name } });
    } catch (caught) {
      const api = caught as ApiError;
      setError(
        api.fields
          ? Object.entries(api.fields)
              .map(([k, v]) => `${k}: ${v}`)
              .join('. ')
          : msg(caught),
      );
    } finally {
      setBusy(false);
    }
  }
  async function removeImage(publicId: string) {
    if (id) setExisting((await productApi.removeImage(id, publicId)).product);
  }
  async function primary(publicId: string) {
    if (id && existing)
      setExisting(
        (
          await productApi.reorder(id, [
            publicId,
            ...existing.images
              .filter((x) => x.publicId !== publicId)
              .map((x) => x.publicId),
          ])
        ).product,
      );
  }
  async function moveExisting(publicId: string, delta: number) {
    if (!id || !existing) return;
    const ids = existing.images.map((image) => image.publicId);
    const from = ids.indexOf(publicId);
    const to = Math.max(0, Math.min(ids.length - 1, from + delta));
    if (from === to) return;
    const [moved] = ids.splice(from, 1);
    ids.splice(to, 0, moved!);
    setExisting((await productApi.reorder(id, ids)).product);
  }
  function movePreview(index: number, delta: number) {
    setFiles((current) => {
      const next = [...current];
      const to = Math.max(0, Math.min(next.length - 1, index + delta));
      if (to === index) return current;
      const [moved] = next.splice(index, 1);
      next.splice(to, 0, moved!);
      return next;
    });
  }
  return (
    <Shell title={id ? 'Edit product' : 'Add new product'}>
      <form
        className="space-y-5 rounded-xl border bg-white p-5 sm:p-8"
        onSubmit={submit}
      >
        <ErrorMessage message={error} />
        {(['name', 'category', 'fabricType'] as const).map((key) => (
          <label className="block font-semibold" key={key}>
            {key.replace(/([A-Z])/g, ' $1')}
            <input
              className={inputClass}
              value={String(form[key])}
              onChange={(e) => change(key, e.target.value)}
              required
            />
          </label>
        ))}
        <label className="block font-semibold">
          Description
          <textarea
            className={inputClass}
            rows={4}
            minLength={20}
            value={form.description}
            onChange={(e) => change('description', e.target.value)}
            required
          />
        </label>
        <label className="block font-semibold">
          Colors, comma separated
          <input
            className={inputClass}
            value={form.colors.join(', ')}
            onChange={(e) =>
              change(
                'colors',
                e.target.value
                  .split(',')
                  .map((v) => v.trim())
                  .filter(Boolean),
              )
            }
            required
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-3">
          {(['price', 'moq', 'stock'] as const).map((key) => (
            <label className="font-semibold" key={key}>
              {key}
              <input
                className={inputClass}
                type="number"
                min={key === 'stock' ? 0 : 1}
                value={form[key] || ''}
                onChange={(e) => change(key, Number(e.target.value))}
                required
              />
            </label>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="font-semibold">
            Unit
            <select
              className={inputClass}
              value={form.unit}
              onChange={(e) => change('unit', e.target.value)}
            >
              <option value="meter">Meter</option>
              <option value="yard">Yard</option>
              <option value="piece">Piece</option>
              <option value="kilogram">Kilogram</option>
            </select>
          </label>
          <label className="font-semibold">
            Composition
            <input
              className={inputClass}
              value={form.specifications.composition ?? ''}
              onChange={(e) =>
                change('specifications', {
                  ...form.specifications,
                  composition: e.target.value,
                })
              }
              required
            />
          </label>
        </div>
        <label className="block font-semibold">
          Images
          <input
            className={inputClass}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={(e) =>
              setFiles(Array.from(e.target.files ?? []).slice(0, 5))
            }
          />
        </label>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {previews.map((p, i) => (
            <div key={p.url}>
              <img
                className="aspect-square w-full rounded object-cover"
                src={p.url}
                alt={`Preview ${i + 1}`}
              />
              <button
                type="button"
                onClick={() =>
                  setFiles((all) => [all[i]!, ...all.filter((_, j) => j !== i)])
                }
              >
                Primary
              </button>{' '}
              <button
                type="button"
                disabled={i === 0}
                onClick={() => movePreview(i, -1)}
              >
                Move up
              </button>{' '}
              <button
                type="button"
                disabled={i === previews.length - 1}
                onClick={() => movePreview(i, 1)}
              >
                Move down
              </button>{' '}
              <button
                type="button"
                onClick={() => setFiles((all) => all.filter((_, j) => j !== i))}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
        {existing?.images.map((image) => (
          <div className="flex gap-3" key={image.publicId}>
            <img
              className="h-16 w-16 object-cover"
              src={image.secureUrl}
              alt={image.altText}
            />
            <button type="button" onClick={() => primary(image.publicId)}>
              Make primary
            </button>
            <button
              type="button"
              onClick={() => moveExisting(image.publicId, -1)}
            >
              Move up
            </button>
            <button
              type="button"
              onClick={() => moveExisting(image.publicId, 1)}
            >
              Move down
            </button>
            <button type="button" onClick={() => removeImage(image.publicId)}>
              Remove
            </button>
          </div>
        ))}
        {progress > 0 && (
          <progress className="w-full" max="100" value={progress} />
        )}
        <button className={buttonClass} disabled={busy}>
          {busy ? 'Saving product…' : 'Save product'}
        </button>
      </form>
    </Shell>
  );
}
