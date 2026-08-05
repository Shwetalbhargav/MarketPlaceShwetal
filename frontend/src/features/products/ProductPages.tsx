import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type * as React from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiError } from '../auth/api';
import { buttonClass, ErrorMessage, inputClass } from '../auth/AuthLayout';
import { productApi, uploadImages } from './product.api';
import type { Product, ProductInput } from './product.types';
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
  } | null>(null);
  useEffect(() => {
    productApi.dashboard().then((r) => setData(r.summary));
  }, []);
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
      {!data ? (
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
export function ProductManagementPage() {
  const [items, setItems] = useState<Product[] | null>(null);
  const load = () => productApi.list().then((r) => setItems(r.items));
  useEffect(() => {
    load();
  }, []);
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
      {items === null ? (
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
    </Shell>
  );
}
export function InventoryPage() {
  const [items, setItems] = useState<Product[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    productApi.list().then((r) => setItems(r.items));
  }, []);
  async function adjust(p: Product, n: number) {
    try {
      const r = await productApi.inventory(p._id, n);
      setItems((all) => all.map((x) => (x._id === p._id ? r.product : x)));
    } catch (e) {
      setError(msg(e));
    }
  }
  async function toggle(p: Product) {
    const r = await productApi.availability(p._id, !p.available);
    setItems((all) => all.map((x) => (x._id === p._id ? r.product : x)));
  }
  return (
    <Shell title="Inventory management">
      <ErrorMessage message={error} />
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
