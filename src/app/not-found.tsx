import Link from "next/link";
import { getServerLocale } from "@/lib/locale";
import { t } from "@/lib/messages";

export default async function NotFound() {
  const locale = await getServerLocale();
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 text-center text-foreground">
      <section>
        <p className="text-sm font-bold uppercase tracking-[.18em] text-primary">404</p>
        <h1 className="mt-3 text-4xl font-semibold">{t(locale, "sys.404.title")}</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {t(locale, "sys.404.body")}
        </p>
        <Link
          className="mt-6 inline-flex bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
          href="/admin"
        >
          {t(locale, "sys.404.back")}
        </Link>
      </section>
    </main>
  );
}
