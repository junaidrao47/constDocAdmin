"use client";

import { useRouter } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { ADMIN_NAV } from "@/components/nav-config";
import { useAuth } from "@/lib/auth-context";
import { t } from "@/lib/messages";
import { useLocale } from "@/lib/use-locale";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { session, isLoading, logout } = useAuth();
  const router = useRouter();
  const locale = useLocale();

  if (isLoading) return <div className="min-h-screen bg-background" />;
  if (!session) {
    router.replace("/admin/login");
    return null;
  }
  if (session.user.role !== "admin") {
    router.replace("/staff");
    return null;
  }

  return (
    <AppShell
      items={ADMIN_NAV}
      subtitle={t(locale, "shell.subtitle.admin")}
      userLabel={session.user.name ?? session.user.email}
      roleLabel={t(locale, "role.admin")}
      onSignOut={() => {
        logout();
        router.replace("/admin/login");
      }}
    >
      {children}
    </AppShell>
  );
}
