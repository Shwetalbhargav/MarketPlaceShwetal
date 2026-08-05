import { Link, Route, Routes } from 'react-router-dom';

function HomePage() {
  return (
    <main
      id="main-content"
      className="mx-auto flex w-full max-w-content flex-1 items-center px-4 py-16 sm:px-6 lg:px-10"
    >
      <section className="max-w-2xl" aria-labelledby="welcome-title">
        <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-terracotta">
          Textiles, thoughtfully sourced
        </p>
        <h1
          id="welcome-title"
          className="font-display text-4xl font-bold leading-tight text-forest sm:text-5xl"
        >
          The FabricFlow marketplace foundation is ready.
        </h1>
        <p className="mt-6 max-w-xl text-lg leading-8 text-ink/75">
          A dependable starting point for buyers and suppliers to discover,
          evaluate, and manage exceptional fabrics.
        </p>
      </section>
    </main>
  );
}

export function App() {
  return (
    <div className="flex min-h-screen min-w-0 flex-col bg-surface text-ink">
      <a
        href="#main-content"
        className="sr-only z-50 bg-white p-3 focus:not-sr-only focus:absolute focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <header className="border-b border-forest/10 bg-white">
        <nav
          aria-label="Primary navigation"
          className="mx-auto flex max-w-content items-center justify-between px-4 py-5 sm:px-6 lg:px-10"
        >
          <Link
            to="/"
            className="font-display text-2xl font-bold text-forest focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-forest"
          >
            FabricFlow
          </Link>
          <span className="text-sm font-semibold text-forest/70">
            Marketplace
          </span>
        </nav>
      </header>
      <Routes>
        <Route path="*" element={<HomePage />} />
      </Routes>
      <footer className="border-t border-forest/10 px-4 py-5 text-center text-sm text-ink/65">
        Built for the fabric trade.
      </footer>
    </div>
  );
}
