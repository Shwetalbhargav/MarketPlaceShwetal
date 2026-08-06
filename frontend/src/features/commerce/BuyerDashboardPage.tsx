import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { profileApi } from '../profiles/profile.api';
import type { BuyerProfile } from '../profiles/profile.types';
import { commerceApi } from './commerce.api';
import type { FulfillmentStatus, Order } from './commerce.types';

const labels: Record<FulfillmentStatus, string> = { pending: 'Pending', accepted: 'Accepted', preparing: 'Preparing', ready_for_dispatch: 'Ready for dispatch', completed: 'Completed' };
const money = (value: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(value);

export function BuyerDashboardPage() {
  const [profile, setProfile] = useState<Partial<BuyerProfile> | null>(null);
  const [current, setCurrent] = useState<Order[]>([]);
  const [previousCount, setPreviousCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    setLoading(true); setError('');
    Promise.all([profileApi.me(), commerceApi.buyerOrders('?view=current&limit=4'), commerceApi.buyerOrders('?view=previous&limit=1')])
      .then(([profileResult, currentResult, previousResult]) => { setProfile(profileResult.profile as Partial<BuyerProfile>); setCurrent(currentResult.items); setPreviousCount(previousResult.pagination.total); })
      .catch((caught: unknown) => setError(caught instanceof Error ? caught.message : 'Unable to load your dashboard'))
      .finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);
  return <main id="main-content" className="mx-auto w-full max-w-content flex-1 px-4 py-10 sm:px-6">
    <p className="text-xs font-semibold uppercase tracking-widest text-terracotta">Buyer workspace</p>
    <h1 className="mt-2 font-display text-4xl text-forest sm:text-5xl">Buyer dashboard</h1>
    <p className="mt-2 text-ink/65">Review your sourcing profile, active purchases, and completed order history.</p>
    {error && <section className="mt-6 rounded-xl border border-red-200 bg-red-50 p-5" role="alert">{error}<button className="ml-3 font-semibold underline" onClick={load}>Try again</button></section>}
    {loading ? <p className="mt-8" role="status">Loading buyer dashboard…</p> : <>
      <section className="mt-8 grid gap-4 sm:grid-cols-3" aria-label="Buyer overview">
        <Link className="rounded-xl border bg-white p-5 shadow-sm" to="/profile"><span className="text-sm text-ink/60">Profile</span><strong className="mt-2 block text-xl text-forest">{profile?.businessType || 'View profile'}</strong><span className="mt-3 block font-semibold underline">View profile</span></Link>
        <Link className="rounded-xl border bg-white p-5 shadow-sm" to="/orders"><span className="text-sm text-ink/60">Current orders</span><strong className="mt-2 block text-3xl text-forest">{current.length}</strong><span className="mt-3 block font-semibold underline">View current orders</span></Link>
        <Link className="rounded-xl border bg-white p-5 shadow-sm" to="/orders"><span className="text-sm text-ink/60">Previous orders</span><strong className="mt-2 block text-3xl text-forest">{previousCount}</strong><span className="mt-3 block font-semibold underline">View order history</span></Link>
      </section>
      <section className="mt-10"><div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-display text-3xl text-forest">Order status</h2><p className="text-ink/65">Basic fulfillment progress for your current orders.</p></div><Link className="font-semibold underline" to="/orders">All orders</Link></div>
        {!current.length ? <div className="mt-5 rounded-xl border border-dashed bg-white p-8 text-center">No orders currently in progress.</div> : <div className="mt-5 grid gap-4 lg:grid-cols-2">{current.map((order) => <article className="rounded-xl border bg-white p-5" key={order._id}><div className="flex justify-between gap-3"><div><h3 className="font-display text-xl">{order.orderNumber}</h3><p className="mt-1 text-sm text-ink/60">{order.lines.length} item(s) · {money(order.total)}</p></div><span className="h-fit rounded-full bg-forest/10 px-3 py-1 text-sm font-semibold text-forest">{labels[order.status]}</span></div><div className="mt-4 h-2 overflow-hidden rounded-full bg-forest/10"><div className="h-full bg-terracotta" style={{ width: `${((['pending', 'accepted', 'preparing', 'ready_for_dispatch', 'completed'].indexOf(order.status) + 1) / 5) * 100}%` }} /></div><Link className="mt-4 inline-block font-semibold underline" to={`/orders/${order.orderNumber}`}>Track order</Link></article>)}</div>}
      </section>
    </>}
  </main>;
}
