import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ApiError } from '../auth/api';
import { buttonClass, inputClass } from '../auth/AuthLayout';
import { commerceApi } from './commerce.api';
import type { FulfillmentStatus, Order, SupplierOrder } from './commerce.types';

const labels: Record<FulfillmentStatus, string> = {
  pending: 'Pending', accepted: 'Accepted', preparing: 'Preparing',
  ready_for_dispatch: 'Ready for dispatch', completed: 'Completed',
};
const next: Partial<Record<FulfillmentStatus, FulfillmentStatus>> = {
  pending: 'accepted', accepted: 'preparing', preparing: 'ready_for_dispatch', ready_for_dispatch: 'completed',
};
const message = (error: unknown) => error instanceof ApiError || error instanceof Error ? error.message : 'Request failed';
const money = (value: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(value);
const date = (value: string) => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
function Status({ value }: { value: FulfillmentStatus }) {
  return <span className="inline-block rounded bg-forest/10 px-3 py-1 text-sm font-semibold text-forest">{labels[value]}</span>;
}
function State({ title, body, retry }: { title: string; body: string; retry?: () => void }) {
  return <section className="rounded-xl border border-dashed bg-white p-10 text-center" role={retry ? 'alert' : 'status'}>
    <h2 className="font-display text-2xl text-forest">{title}</h2><p className="mt-2 text-ink/70">{body}</p>
    {retry && <button className="mt-5 font-semibold underline" onClick={retry}>Try again</button>}
  </section>;
}
function Pager({ page, pages, setPage }: { page: number; pages: number; setPage: (page: number) => void }) {
  return pages > 1 ? <nav aria-label="Order pages" className="mt-6 flex justify-center gap-5">
    <button disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page} of {pages}</span>
    <button disabled={page === pages} onClick={() => setPage(page + 1)}>Next</button>
  </nav> : null;
}

export function BuyerOrdersPage() {
  const [items, setItems] = useState<Order[] | null>(null); const [view, setView] = useState('current');
  const [page, setPage] = useState(1); const [pages, setPages] = useState(1); const [error, setError] = useState('');
  const load = useCallback(() => { setItems(null); setError(''); commerceApi.buyerOrders(`?view=${view}&page=${page}`).then((r) => { setItems(r.items); setPages(Math.max(1, r.pagination.pages)); }).catch((e) => setError(message(e))); }, [page, view]);
  useEffect(load, [load]);
  return <main id="main-content" className="mx-auto w-full max-w-content flex-1 px-4 py-10 sm:px-6">
    <h1 className="font-display text-4xl text-forest">Your orders</h1>
    <div className="my-6 flex gap-3" role="group" aria-label="Order history view">
      {['current', 'previous'].map((value) => <button className={view === value ? buttonClass + ' w-auto' : 'rounded border px-5 py-3 font-semibold'} key={value} onClick={() => { setPage(1); setView(value); }}>{value === 'current' ? 'Current orders' : 'Previous orders'}</button>)}
    </div>
    {error ? <State title="Orders unavailable" body={error} retry={load} /> : items === null ? <p role="status">Loading orders…</p> : !items.length ? <State title="No orders found" body={view === 'current' ? 'You have no orders in progress.' : 'Completed orders will appear here.'} /> : <div className="space-y-4">{items.map((order) => <article className="rounded-xl border bg-white p-5" key={order._id}>
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-display text-2xl">{order.orderNumber}</h2><p>{date(order.createdAt)} · {order.lines.length} item(s)</p></div><Status value={order.status} /></div>
      <div className="mt-4 flex items-center justify-between"><strong>{money(order.total)}</strong><Link className="font-semibold underline" to={`/orders/${order.orderNumber}`}>View details</Link></div>
    </article>)}</div>}
    <Pager page={page} pages={pages} setPage={setPage} />
  </main>;
}

function Lines({ order }: { order: Order | SupplierOrder }) { return <div className="divide-y rounded-xl border bg-white">{order.lines.map((line) => <article className="flex gap-4 p-5" key={line.productId}>{line.imageUrl && <img className="h-20 w-20 object-cover" src={line.imageUrl} alt={line.imageAlt ?? ''} />}<div className="min-w-0 flex-1"><h3 className="font-semibold">{line.name}</h3><p>{line.quantity} {line.unit} × {money(line.unitPrice)}</p></div><strong>{money(line.subtotal)}</strong></article>)}</div>; }
function Address({ order }: { order: Order | SupplierOrder }) { const a = order.shippingAddress; return <address className="not-italic">{a.recipient}{a.company && <><br />{a.company}</>}<br />{a.line1}{a.line2 && <><br />{a.line2}</>}<br />{a.city}, {a.state} {a.postalCode}<br />{a.country}<br />{a.phone}</address>; }

export function BuyerOrderDetailPage() {
  const { orderNumber = '' } = useParams(); const [order, setOrder] = useState<Order | null>();
  const load = useCallback(() => { setOrder(undefined); commerceApi.order(orderNumber).then((r) => setOrder(r.order)).catch(() => setOrder(null)); }, [orderNumber]); useEffect(load, [load]);
  if (order === undefined) return <main id="main-content" className="mx-auto max-w-content flex-1 p-6">Loading order…</main>;
  if (order === null) return <main id="main-content" className="mx-auto max-w-content flex-1 p-6"><State title="Order not found" body="This order is unavailable or does not belong to you." retry={load} /></main>;
  return <main id="main-content" className="mx-auto w-full max-w-content flex-1 px-4 py-10 sm:px-6"><Link to="/orders">← All orders</Link><div className="my-6 flex flex-wrap justify-between gap-3"><h1 className="font-display text-4xl text-forest">{order.orderNumber}</h1><Status value={order.status} /></div><div className="grid gap-6 lg:grid-cols-[2fr_1fr]"><div><Lines order={order} /><h2 className="mt-8 font-display text-2xl">Status by supplier</h2><div className="mt-3 space-y-3">{order.fulfillments.map((f) => <div className="rounded border bg-white p-4" key={f.supplierId}><Status value={f.status} /><p className="mt-2 text-sm">Updated {date(f.statusUpdatedAt)}</p></div>)}</div></div><aside className="rounded-xl border bg-white p-5"><h2 className="mb-3 font-display text-2xl">Shipping address</h2><Address order={order} /><p className="mt-5 text-sm text-ink/60">Status updates simulate fulfillment. FabricFlow does not provide live delivery tracking.</p></aside></div></main>;
}

export function SupplierOrdersPage() {
  const [items, setItems] = useState<SupplierOrder[] | null>(null); const [status, setStatus] = useState(''); const [page, setPage] = useState(1); const [pages, setPages] = useState(1); const [error, setError] = useState('');
  const load = useCallback(() => { setItems(null); setError(''); commerceApi.supplierOrders(`?page=${page}${status ? `&status=${status}` : ''}`).then((r) => { setItems(r.items); setPages(Math.max(1, r.pagination.pages)); }).catch((e) => setError(message(e))); }, [page, status]); useEffect(load, [load]);
  return <main id="main-content" className="mx-auto w-full max-w-content flex-1 px-4 py-10 sm:px-6"><div className="flex flex-wrap justify-between gap-4"><h1 className="font-display text-4xl text-forest">Incoming orders</h1><label className="font-semibold">Filter status<select className={inputClass} value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }}><option value="">All statuses</option>{Object.entries(labels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label></div>
    <div className="mt-6">{error ? <State title="Orders unavailable" body={error} retry={load} /> : items === null ? <p role="status">Loading incoming orders…</p> : !items.length ? <State title="No incoming orders" body="New Buyer orders containing your products will appear here." /> : <div className="overflow-x-auto rounded-xl border bg-white"><table className="w-full min-w-[640px]"><thead><tr><th className="p-4 text-left">Order</th><th>Status</th><th>Items</th><th>Value</th><th></th></tr></thead><tbody>{items.map((order) => <tr className="border-t" key={order._id}><td className="p-4"><strong>{order.orderNumber}</strong><br /><small>{date(order.createdAt)}</small></td><td><Status value={order.status} /></td><td>{order.lines.length}</td><td>{money(order.subtotal)}</td><td><Link className="font-semibold underline" to={`/supplier/orders/${order.orderNumber}`}>Fulfill</Link></td></tr>)}</tbody></table></div>}<Pager page={page} pages={pages} setPage={setPage} /></div></main>;
}

export function SupplierOrderDetailPage() {
  const { orderNumber = '' } = useParams(); const location = useLocation(); const [order, setOrder] = useState<SupplierOrder | null>(); const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [success, setSuccess] = useState((location.state as { updated?: string } | null)?.updated ?? '');
  const load = useCallback(() => { setOrder(undefined); commerceApi.supplierOrder(orderNumber).then((r) => setOrder(r.order)).catch(() => setOrder(null)); }, [orderNumber]); useEffect(load, [load]);
  async function advance() { if (!order || !next[order.status]) return; setBusy(true); setError(''); setSuccess(''); try { const r = await commerceApi.updateStatus(order.orderNumber, next[order.status]!, order.version); setOrder(r.order); setSuccess(`Order updated to ${labels[r.order.status]}.`); } catch (e) { setError(message(e)); } finally { setBusy(false); } }
  if (order === undefined) return <main id="main-content" className="mx-auto max-w-content flex-1 p-6">Loading order…</main>;
  if (order === null) return <main id="main-content" className="mx-auto max-w-content flex-1 p-6"><State title="Order not found" body="This order has no items assigned to your supplier account." retry={load} /></main>;
  return <main id="main-content" className="mx-auto w-full max-w-content flex-1 px-4 py-10 sm:px-6"><Link to="/supplier/orders">← Incoming orders</Link>{success && <section className="my-5 rounded-xl border border-green-200 bg-green-50 p-5" role="status"><strong>Order updated successfully</strong><p>{success}</p></section>}{error && <section className="my-5 rounded-xl border border-red-200 bg-red-50 p-5" role="alert">{error}</section>}<div className="my-6 flex flex-wrap justify-between gap-3"><div><h1 className="font-display text-4xl text-forest">Fulfill {order.orderNumber}</h1><p>Version {order.version}</p></div><Status value={order.status} /></div><div className="grid gap-6 lg:grid-cols-[2fr_1fr]"><div><Lines order={order} /><h2 className="mt-8 font-display text-2xl">Status history</h2><ol className="mt-3 space-y-3 border-l-2 pl-5">{[...order.events].reverse().map((event, i) => <li key={`${event.occurredAt}-${i}`}><strong>{labels[event.status]}</strong><p className="text-sm">{event.actorRole} · {date(event.occurredAt)}</p></li>)}</ol></div><aside className="space-y-5"><section className="rounded-xl border bg-white p-5"><h2 className="mb-3 font-display text-2xl">Buyer shipping information</h2><Address order={order} /></section><section className="rounded-xl border bg-white p-5"><p>This control records simulated fulfillment only. It does not book a courier or track delivery.</p>{next[order.status] ? <button className={buttonClass + ' mt-5'} disabled={busy} onClick={advance}>{busy ? 'Updating…' : `Mark as ${labels[next[order.status]!]}`}</button> : <p className="mt-4 font-semibold text-forest">Fulfillment completed. No further changes are permitted.</p>}</section></aside></div></main>;
}
