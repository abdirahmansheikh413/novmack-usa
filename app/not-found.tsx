import Link from "next/link";
import { Wordmark } from "@/components/brand/wordmark";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-navy-950 px-6 text-center text-white">
      <div className="max-w-md">
        <Wordmark inverted className="justify-center" />
        <p className="mt-10 font-heading text-7xl font-extrabold text-blue-bright [font-stretch:112%]">404</p>
        <h1 className="mt-2 text-2xl font-extrabold">This page took a wrong turn</h1>
        <p className="mt-2 text-white/75">The page you&apos;re looking for doesn&apos;t exist or has moved.</p>
        <Link href="/" className="mt-8 inline-flex min-h-11 items-center rounded-lg bg-primary px-5 font-semibold text-primary-foreground">
          Back to home
        </Link>
      </div>
    </main>
  );
}
