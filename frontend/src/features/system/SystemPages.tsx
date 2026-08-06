import { Component, useEffect, useState, type ErrorInfo, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

function SystemPage({ eyebrow, title, description, action, secondary }: { eyebrow: string; title: string; description: string; action: { to: string; label: string }; secondary?: { to: string; label: string } }) {
  return <main id="main-content" tabIndex={-1} className="mx-auto grid min-h-[65vh] w-full max-w-content place-items-center px-4 py-16"><section className="max-w-xl border bg-white p-8 text-center sm:p-12" aria-labelledby="system-title"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-terracotta">{eyebrow}</p><h1 id="system-title" className="mt-3 font-display text-4xl text-forest">{title}</h1><p className="mt-4 text-ink/70">{description}</p><div className="mt-7 flex flex-wrap justify-center gap-3"><Link className="bg-forest px-6 py-3 font-semibold text-white" to={action.to}>{action.label}</Link>{secondary && <Link className="border border-forest px-6 py-3 font-semibold text-forest" to={secondary.to}>{secondary.label}</Link>}</div></section></main>;
}
export const NotFoundPage = () => <SystemPage eyebrow="404 · Page not found" title="This page is not in the archive" description="The address may be outdated or the page may have moved." action={{ to: '/marketplace', label: 'Browse marketplace' }} secondary={{ to: '/', label: 'Return home' }} />;
export const SystemErrorPage = ({ retry = () => window.location.reload() }: { retry?: () => void }) => <main id="main-content" tabIndex={-1} className="mx-auto grid min-h-[65vh] max-w-content place-items-center px-4 py-16"><section className="max-w-xl border border-red-200 bg-white p-8 text-center" role="alert"><p className="text-xs font-semibold uppercase tracking-widest text-red-800">500 · System error</p><h1 className="mt-3 font-display text-4xl text-forest">We could not finish that request</h1><p className="mt-4">Your data has not been changed. Try again or return to the marketplace.</p><div className="mt-7 flex flex-wrap justify-center gap-3"><button className="bg-forest px-6 py-3 font-semibold text-white" onClick={retry}>Try again</button><Link className="border border-forest px-6 py-3 font-semibold" to="/marketplace">Marketplace</Link></div></section></main>;
export const MaintenancePage = () => <SystemPage eyebrow="Scheduled maintenance" title="FabricFlow is being carefully rewoven" description="The marketplace is temporarily read-only while maintenance is completed. Please return shortly." action={{ to: '/', label: 'Check again' }} />;
export const OfflinePage = () => <SystemPage eyebrow="You are offline" title="Reconnect to continue sourcing" description="Check your connection, then retry. Previously loaded browser content may still be available." action={{ to: window.location.pathname === '/offline' ? '/' : window.location.pathname, label: 'Try again' }} secondary={{ to: '/marketplace', label: 'Marketplace' }} />;

export function SystemSignals() {
  const [online, setOnline] = useState(navigator.onLine); const navigate = useNavigate(); const location = useLocation();
  useEffect(() => { const on = () => setOnline(true); const off = () => setOnline(false); window.addEventListener('online', on); window.addEventListener('offline', off); return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); }; }, []);
  useEffect(() => { const expired = () => navigate('/session-expired', { replace: true }); window.addEventListener('auth:session-expired', expired); return () => window.removeEventListener('auth:session-expired', expired); }, [navigate]);
  useEffect(() => { const main = document.getElementById('main-content'); if (main) main.tabIndex = -1; main?.focus({ preventScroll: true }); }, [location.pathname]);
  return !online && location.pathname !== '/offline' ? <div className="sticky top-0 z-50 flex flex-wrap items-center justify-center gap-3 bg-terracotta px-4 py-3 text-center font-semibold text-white" role="status">You are offline. Some actions are unavailable. <Link className="underline" to="/offline">Connection help</Link></div> : null;
}
export class AppErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error, info: ErrorInfo) { void error; void info; /* Error reporting is deployment-owned; never render raw error details. */ }
  render() { return this.state.failed ? <SystemErrorPage retry={() => this.setState({ failed: false })} /> : this.props.children; }
}
