"use client";

import { t } from "@/lib/messages";
import { useLocale } from "@/lib/use-locale";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const locale = useLocale();
  return (
    <html lang={locale === "es" ? "es" : "en"}>
      <body className="bg-background text-foreground">
        <main className="flex min-h-screen items-center justify-center px-6 text-center">
          <section>
            <h1 className="text-3xl font-semibold">{t(locale, "sys.gerr.title")}</h1>
            <p className="mt-3 text-sm text-muted-foreground">{t(locale, "sys.gerr.body")}</p>
            <button
              className="mt-6 bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
              onClick={() => reset()}
            >
              {t(locale, "table.retry")}
            </button>
          </section>
        </main>
      </body>
    </html>
  );
}
