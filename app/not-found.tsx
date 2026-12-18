import Link from "next/link";
import { Brand } from "@/components/brand";

export default function NotFound() {
  return (
    <main className="loading-state">
      <Brand />
      <h1>Page unavailable</h1>
      <p>Return to your workspace to find a review.</p>
      <Link href="/" className="button button-primary">Go to workspace</Link>
    </main>
  );
}
