import Link from "next/link";
import { getServerLocale } from "@/lib/locale";
import { t } from "@/lib/messages";

export default async function ForbiddenPage() {
  const locale = await getServerLocale();
  return (
    <main className="flex min-h-screen items-center justify-center bg-primary px-6 text-primary-foreground">
      <section className="max-w-lg border border-border bg-primary p-8">
        <p className="text-sm font-bold uppercase tracking-[0.2em] text-accent">
          {t(locale, "sys.403.eyebrow")}
        </p>
        <h1 className="mt-4 text-3xl font-semibold">{t(locale, "sys.403.title")}</h1>
        <p className="mt-3 text-sm leading-6 text-primary-foreground/70">
          {t(locale, "sys.403.body")}
        </p>
        <Link
          className="mt-7 inline-block text-sm font-semibold text-accent underline underline-offset-4"
          href="/login"
        >
          {t(locale, "sys.403.back")}
        </Link>
      </section>
    </main>
  );
}
