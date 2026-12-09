"use client";

import { t } from "@/lib/messages";
import { useLocale } from "@/lib/use-locale";

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const locale = useLocale();
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 text-foreground">
      <section className="max-w-md border border-destructive/30 bg-card p-8 text-center shadow-lg">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-destructive">
          {t(locale, "sys.err.eyebrow")}
        </p>
        <h1 className="mt-3 text-2xl font-semibold">{t(locale, "sys.err.title")}</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {t(locale, "sys.err.body")}
        </p>
        <button
          className="mt-6 bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
          onClick={() => reset()}
        >
          {t(locale, "table.retry")}
        </button>
      </section>
    </main>
  );
}
