"use client";

import { t } from "@/lib/messages";
import { useLocale } from "@/lib/use-locale";

export default function OversightPage() {
  const locale = useLocale();
  return (
    <section className="p-5 sm:p-8">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">{t(locale, "staff.oversight.eyebrow")}</p>
      <h1 className="mt-2 text-3xl font-semibold">{t(locale, "staff.oversight.title")}</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        {t(locale, "staff.oversight.body")}
      </p>
    </section>
  );
}
