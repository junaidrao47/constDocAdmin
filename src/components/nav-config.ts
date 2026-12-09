import type { MessageKey } from "@/lib/messages";
import type { UserRole } from "@/lib/types";

export interface NavItem {
  href: string;
  /** i18n key resolved to the active locale by the rendering shell. */
  labelKey: MessageKey;
  /**
   * Whether the route exists yet. `false` renders a dimmed non-link instead of a live
   * link to the 404 page; flip it in the same PR that adds the page.
   */
  ready: boolean;
  /** Restricts the item to these roles. Omitted means every role in that portal. */
  roles?: UserRole[];
}

/**
 * Admin sidebar, in the order the modules are worked through.
 *
 * Analytics reads the real `GET /admin/analytics/overview` (the bare `GET /admin/analytics`
 * stays a stub). Customers reads `GET /admin/customers` — the account-approval lifecycle,
 * separate from the raw `/admin/users` table.
 */
export const ADMIN_NAV: NavItem[] = [
  { href: "/admin", labelKey: "nav.admin.dashboard", ready: true },
  { href: "/admin/analytics", labelKey: "nav.admin.analytics", ready: true },
  { href: "/admin/homepage", labelKey: "nav.admin.homepage", ready: true },
  { href: "/admin/content", labelKey: "nav.admin.content", ready: true },
  { href: "/admin/quotations", labelKey: "nav.admin.quotations", ready: true },
  { href: "/admin/invoices", labelKey: "nav.admin.invoices", ready: false },
  { href: "/admin/documents", labelKey: "nav.admin.documents", ready: true },
  { href: "/admin/customers", labelKey: "nav.admin.customers", ready: true },
  { href: "/admin/categories", labelKey: "nav.admin.categories", ready: true },
  { href: "/admin/packages", labelKey: "nav.admin.packages", ready: true },
  { href: "/admin/services", labelKey: "nav.admin.services", ready: true },
  { href: "/admin/calculator", labelKey: "nav.admin.calculator", ready: true },
  { href: "/admin/settings", labelKey: "nav.admin.settings", ready: true },
  { href: "/admin/users", labelKey: "nav.admin.users", ready: true },
];

/**
 * Staff sidebar — a separate list, not a filtered admin one. Agents and managers work
 * a queue; they do not administer the platform.
 *
 * Labels are i18n keys resolved by the shell; `staff-layout.test.tsx` asserts the English
 * strings and the test setup pins the locale to `en`.
 */
export const STAFF_NAV: NavItem[] = [
  { href: "/documents", labelKey: "nav.staff.documents", ready: true },
  { href: "/customers", labelKey: "nav.staff.customers", ready: true },
  { href: "/oversight", labelKey: "nav.staff.oversight", ready: true, roles: ["manager"] },
  { href: "/quotations", labelKey: "nav.staff.quotations", ready: true },
];

/** Narrows a nav list to one role. An item with no `roles` is visible to all of them. */
export function navForRole(items: NavItem[], role: UserRole | undefined): NavItem[] {
  return items.filter((item) => !item.roles || (role !== undefined && item.roles.includes(role)));
}
