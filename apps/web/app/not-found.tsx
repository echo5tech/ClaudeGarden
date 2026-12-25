import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <h1 className="display-title">Page not found</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        We couldn&apos;t find what you were looking for. It may have been moved,
        or the garden may be private.
      </p>
      <Link href="/" className="text-link">
        Back to Today
      </Link>
    </main>
  );
}
