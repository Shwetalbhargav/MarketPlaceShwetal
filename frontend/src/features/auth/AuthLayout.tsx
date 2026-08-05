import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

export function AuthLayout({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <main
      id="main-content"
      className="mx-auto flex w-full max-w-content flex-1 items-center justify-center px-4 py-12 sm:px-6"
    >
      <section
        className="w-full max-w-md rounded-xl border border-forest/10 bg-white p-6 shadow-sm sm:p-10"
        aria-labelledby="page-title"
      >
        <Link to="/" className="font-display text-xl font-bold text-forest">
          FabricFlow
        </Link>
        <p className="mt-8 text-xs font-semibold uppercase tracking-[0.16em] text-terracotta">
          {eyebrow}
        </p>
        <h1
          id="page-title"
          className="mt-2 font-display text-3xl font-bold leading-tight text-forest sm:text-4xl"
        >
          {title}
        </h1>
        <p className="mt-3 leading-6 text-ink/70">{description}</p>
        <div className="mt-8">{children}</div>
      </section>
    </main>
  );
}

export const inputClass =
  'mt-2 w-full rounded-lg border border-forest/20 bg-white px-3 py-3 text-base focus:border-forest focus:ring-2 focus:ring-forest/20';
export const buttonClass =
  'w-full rounded-lg bg-forest px-4 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60';
export function ErrorMessage({ message }: { message: string }) {
  return message ? (
    <p
      role="alert"
      aria-live="assertive"
      className="rounded-lg bg-red-50 p-3 text-sm text-red-800"
    >
      {message}
    </p>
  ) : null;
}
