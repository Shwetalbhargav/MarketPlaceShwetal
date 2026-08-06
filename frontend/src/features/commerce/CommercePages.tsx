import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiError } from '../auth/api';
import { buttonClass, inputClass } from '../auth/AuthLayout';
import { commerceApi } from './commerce.api';
import type { Cart, Order, ShippingAddress } from './commerce.types';

const formatMoney = (amount: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(
    amount,
  );
const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'The request could not be completed';
function CommerceError({
  message,
  retry,
}: {
  message: string;
  retry?: () => void;
}) {
  if (!message) return null;
  return (
    <section className="mb-5 border border-red-200 bg-red-50 p-4" role="alert">
      <p>{message}</p>
      {retry && (
        <button className="mt-2 font-semibold underline" onClick={retry}>
          Try again
        </button>
      )}
    </section>
  );
}
function Summary({ cart }: { cart: Cart }) {
  return (
    <aside className="border border-forest/15 bg-white p-6 lg:sticky lg:top-6">
      <h2 className="font-display text-2xl text-forest">Order summary</h2>
      <div className="mt-5 flex justify-between">
        <span>Subtotal</span>
        <strong>{formatMoney(cart.subtotal)}</strong>
      </div>
      <div className="mt-3 flex justify-between border-t pt-3 text-lg">
        <span>Total</span>
        <strong>{formatMoney(cart.total)}</strong>
      </div>
      <p className="mt-2 text-sm text-ink/60">
        INR · Taxes and freight are not calculated in this prototype.
      </p>
    </aside>
  );
}
export function CartPage() {
  const [cart, setCart] = useState<Cart | null>(null);
  const [drafts, setDrafts] = useState<Record<string, number>>({});
  const [error, setError] = useState('');
  const load = useCallback(() => {
    setError('');
    commerceApi
      .cart()
      .then(({ cart: value }) => {
        setCart(value);
        setDrafts(
          Object.fromEntries(
            value.lines.map((line) => [line.productId, line.quantity]),
          ),
        );
      })
      .catch((caught) => setError(errorMessage(caught)));
  }, []);
  useEffect(() => load(), [load]);
  async function update(productId: string) {
    try {
      setError('');
      const result = await commerceApi.update(
        productId,
        drafts[productId] ?? 0,
      );
      setCart(result.cart);
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }
  async function remove(productId: string) {
    try {
      const result = await commerceApi.remove(productId);
      setCart(result.cart);
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }
  return (
    <main
      className="mx-auto w-full max-w-content px-4 py-10 sm:px-6"
      id="main-content"
    >
      <h1 className="font-display text-4xl text-forest sm:text-5xl">
        Shopping cart
      </h1>
      <p className="mt-2 text-ink/65">
        Your validated cart is saved to your Buyer account.
      </p>
      <div className="mt-8">
        <CommerceError message={error} retry={load} />
        {cart === null ? (
          <p role="status">Loading cart…</p>
        ) : cart.lines.length === 0 ? (
          <section className="border border-dashed p-12 text-center">
            <h2 className="font-display text-3xl text-forest">
              Your cart is empty
            </h2>
            <Link
              className="mt-5 inline-block bg-forest px-5 py-3 font-semibold text-white"
              to="/marketplace"
            >
              Browse fabrics
            </Link>
          </section>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
            <section className="space-y-5">
              {cart.lines.map((line) => (
                <article
                  className="grid gap-5 border bg-white p-5 sm:grid-cols-[112px_minmax(0,1fr)]"
                  key={line.productId}
                >
                  {line.imageUrl ? (
                    <img
                      alt={line.imageAlt ?? line.name}
                      className="aspect-square w-full object-cover"
                      height="112"
                      loading="lazy"
                      src={line.imageUrl}
                      width="112"
                    />
                  ) : (
                    <div className="aspect-square bg-forest/5" />
                  )}
                  <div className="min-w-0">
                    <div className="flex justify-between gap-3">
                      <div>
                        <Link
                          className="font-display text-2xl text-forest"
                          to={`/fabrics/${line.catalogSlug}`}
                        >
                          {line.name}
                        </Link>
                        <p className="text-sm text-ink/60">
                          {formatMoney(line.unitPrice)} per {line.unit}
                        </p>
                      </div>
                      <button
                        aria-label={`Remove ${line.name}`}
                        className="text-red-700 underline"
                        onClick={() => remove(line.productId)}
                      >
                        Remove
                      </button>
                    </div>
                    <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
                      <label className="font-semibold">
                        Quantity ({line.unit})
                        <input
                          className={`${inputClass} w-32`}
                          min="1"
                          onChange={(event) =>
                            setDrafts({
                              ...drafts,
                              [line.productId]: Number(event.target.value),
                            })
                          }
                          step="1"
                          type="number"
                          value={drafts[line.productId] ?? line.quantity}
                        />
                      </label>
                      <button
                        className="border border-forest px-4 py-2 font-semibold"
                        onClick={() => update(line.productId)}
                      >
                        Update
                      </button>
                      <strong>{formatMoney(line.subtotal)}</strong>
                    </div>
                  </div>
                </article>
              ))}
              <button
                className="font-semibold text-red-700 underline"
                onClick={async () => {
                  await commerceApi.clear();
                  setCart({ ...cart, lines: [], subtotal: 0, total: 0 });
                }}
              >
                Clear cart
              </button>
            </section>
            <div>
              <Summary cart={cart} />
              <Link
                className={`${buttonClass} mt-4 block text-center`}
                to="/checkout"
              >
                Continue to checkout
              </Link>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

const blankAddress: ShippingAddress = {
  recipient: '',
  company: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  postalCode: '',
  country: 'India',
  phone: '',
};
export function CheckoutPage() {
  const [preview, setPreview] = useState<Cart | null>(null);
  const [address, setAddress] = useState<ShippingAddress>(blankAddress);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const key = useRef(crypto.randomUUID());
  const navigate = useNavigate();
  const load = useCallback(() => {
    setError('');
    commerceApi
      .preview()
      .then(({ preview: value }) => setPreview(value))
      .catch((caught) => setError(errorMessage(caught)));
  }, []);
  useEffect(() => load(), [load]);
  const change = (field: keyof ShippingAddress, value: string) =>
    setAddress({ ...address, [field]: value });
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const { order } = await commerceApi.place(address, key.current);
      navigate(`/orders/${order.orderNumber}/confirmed`, { replace: true });
    } catch (caught) {
      const api = caught as ApiError;
      setError(
        api.fields
          ? Object.entries(api.fields)
              .map(([field, message]) => `${field}: ${message}`)
              .join('. ')
          : errorMessage(caught),
      );
      setBusy(false);
      commerceApi
        .preview()
        .then(({ preview: value }) => setPreview(value))
        .catch(() => undefined);
    }
  }
  return (
    <main
      className="mx-auto w-full max-w-content px-4 py-10 sm:px-6"
      id="main-content"
    >
      <Link className="font-semibold underline" to="/cart">
        Back to cart
      </Link>
      <h1 className="mt-5 font-display text-4xl text-forest sm:text-5xl">
        Checkout
      </h1>
      <p className="mt-2 text-ink/65">
        Review your order and provide a shipping address. No payment is
        collected.
      </p>
      <CommerceError message={error} retry={load} />
      {preview === null ? (
        <p role="status">Loading order review…</p>
      ) : (
        <form
          className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]"
          onSubmit={submit}
        >
          <section className="border bg-white p-5 sm:p-7">
            <h2 className="font-display text-2xl text-forest">
              Shipping address
            </h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {(
                [
                  'recipient',
                  'company',
                  'line1',
                  'line2',
                  'city',
                  'state',
                  'postalCode',
                  'country',
                  'phone',
                ] as const
              ).map((field) => (
                <label
                  className={`font-semibold ${field === 'line1' || field === 'line2' ? 'sm:col-span-2' : ''}`}
                  key={field}
                >
                  {{
                    recipient: 'Recipient',
                    company: 'Company (optional)',
                    line1: 'Address line 1',
                    line2: 'Address line 2 (optional)',
                    city: 'City',
                    state: 'State',
                    postalCode: 'Postal code',
                    country: 'Country',
                    phone: 'Phone',
                  }[field]}
                  <input
                    className={inputClass}
                    onChange={(event) => change(field, event.target.value)}
                    required={!['company', 'line2'].includes(field)}
                    value={address[field] ?? ''}
                  />
                </label>
              ))}
            </div>
            <h2 className="mt-8 font-display text-2xl text-forest">
              Order review
            </h2>
            <div className="mt-4 divide-y border-y">
              {preview.lines.map((line) => (
                <div
                  className="flex justify-between gap-4 py-4"
                  key={line.productId}
                >
                  <div>
                    <strong>{line.name}</strong>
                    <p className="text-sm text-ink/60">
                      {line.quantity} {line.unit} ×{' '}
                      {formatMoney(line.unitPrice)}
                    </p>
                  </div>
                  <strong>{formatMoney(line.subtotal)}</strong>
                </div>
              ))}
            </div>
          </section>
          <div>
            <Summary cart={preview} />
            <button className={`${buttonClass} mt-4`} disabled={busy}>
              {busy ? 'Placing order…' : 'Place order'}
            </button>
          </div>
        </form>
      )}
    </main>
  );
}

export function OrderConfirmationPage() {
  const { orderNumber = '' } = useParams();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    setError('');
    commerceApi
      .order(orderNumber)
      .then(({ order: value }) => setOrder(value))
      .catch((caught) => setError(errorMessage(caught)));
  }, [orderNumber]);
  useEffect(() => load(), [load]);
  return (
    <main
      className="mx-auto flex w-full max-w-2xl flex-1 items-center px-4 py-16 text-center"
      id="main-content"
    >
      <section className="w-full border bg-white p-8 sm:p-12">
        <CommerceError message={error} retry={load} />
        {!error && !order ? (
          <p role="status">Loading confirmation…</p>
        ) : (
          order && (
            <>
              <div
                aria-hidden="true"
                className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-green-100 text-3xl text-forest"
              >
                ✓
              </div>
              <h1 className="mt-6 font-display text-4xl text-forest">
                Order confirmed
              </h1>
              <p className="mt-3">Your no-payment order has been recorded.</p>
              <p className="mt-5 text-sm uppercase tracking-widest text-ink/60">
                Order number
              </p>
              <strong className="mt-1 block text-xl">
                {order.orderNumber}
              </strong>
              <p className="mt-4">Total {formatMoney(order.total)}</p>
              <p className="mt-2 text-sm text-ink/60">
                Status: Placed · Shipping to {order.shippingAddress.city},{' '}
                {order.shippingAddress.country}
              </p>
              <Link
                className="mt-8 inline-block bg-forest px-5 py-3 font-semibold text-white"
                to="/marketplace"
              >
                Continue browsing
              </Link>
            </>
          )
        )}
      </section>
    </main>
  );
}
