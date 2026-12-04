import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-full place-items-center px-6 text-center">
      <div>
        <p className="text-sm text-muted">404</p>
        <h1 className="mt-2 text-2xl font-semibold">Cette page n’existe pas.</h1>
        <Link href="/" className="mt-4 inline-block text-accent">
          Retour à l’assistant
        </Link>
      </div>
    </main>
  );
}
