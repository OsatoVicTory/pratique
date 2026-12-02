import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";

/** Any path the app doesn't know. */
export function NotFound() {
  return (
    <section className="mx-auto max-w-xl py-16 text-center">
      <p className="eyebrow">404 · Not found</p>
      <h1 className="mt-3 text-4xl font-semibold">This page doesn't exist.</h1>
      <p className="mt-4 text-sub">The link may be mistyped or out of date. Nothing about your vault has changed.</p>
      <Link to="/" className="btn btn-primary mt-8">
        <ArrowLeft aria-hidden size={16} /> Back to the vault
      </Link>
    </section>
  );
}
