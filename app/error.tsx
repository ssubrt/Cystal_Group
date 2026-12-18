"use client";

import Link from "next/link";
import { Brand } from "@/components/brand";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className="loading-state">
      <Brand />
      <h1>The workspace is unavailable</h1>
      <p>Try again in a moment.</p>
      <div className="inline-actions">
        <Link href="/" className="button button-secondary">Go to sign-in</Link>
        <button type="button" className="button button-primary" onClick={retry}>Try again</button>
      </div>
    </main>
  );
}
