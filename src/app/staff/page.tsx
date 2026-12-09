"use client";

import Link from "next/link";
import { FileCheck2, Users } from "lucide-react";
import StaffLayout from "@/app/(staff)/layout";
import { useAuth } from "@/lib/auth-context";
import { t } from "@/lib/messages";
import { useLocale } from "@/lib/use-locale";

function StaffDashboardContent() {
  const locale = useLocale();
  const { session } = useAuth();

  return (
    <div className="p-5 sm:p-8">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">{t(locale, "staff.ws")}</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">
        {t(locale, "sys.sd.greeting", { name: session?.user.name ?? session?.user.email ?? "" })}
      </h1>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
        {t(locale, "sys.sd.intro")}
      </p>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <Link
          className="border border-border bg-card p-6 shadow-sm transition hover:border-primary"
          href="/documents"
        >
          <FileCheck2 className="text-primary" />
          <h2 className="mt-5 text-lg font-semibold">{t(locale, "sys.sd.reviewTitle")}</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {t(locale, "sys.sd.reviewBody")}
          </p>
        </Link>
        <Link
          className="border border-border bg-card p-6 shadow-sm transition hover:border-primary"
          href="/customers"
        >
          <Users className="text-primary" />
          <h2 className="mt-5 text-lg font-semibold">{t(locale, "cust.title")}</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {t(locale, "sys.sd.customersBody")}
          </p>
        </Link>
      </div>
    </div>
  );
}

export default function StaffDashboardPage() {
  return (
    <StaffLayout>
      <StaffDashboardContent />
    </StaffLayout>
  );
}
