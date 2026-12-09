"use client";

import { t } from "@/lib/messages";
import { useLocale } from "@/lib/use-locale";

export default function Loading() {
  const locale = useLocale();
  return (
    <main className="flex min-h-screen items-center justify-center bg-background text-muted-foreground">
      <div className="text-center">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-warning/30 border-t-amber-700" />
        <p className="mt-4 text-sm font-medium">{t(locale, "sys.loading")}</p>
      </div>
    </main>
  );
}
