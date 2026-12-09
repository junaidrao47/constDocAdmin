# Admin-portal bilingual (i18n) — work handoff

## ✅ COMPLETE (2026-12-07)
Every admin + staff screen, feature component, and system page is bilingual (es-MX / en). Full gate passed:
`tsc` clean · `lint` 0 errors (2 pre-existing homepage warnings) · **101/101 tests pass** · `npm run build` succeeds (26 routes).
The only remaining unrelated item is the separate Next.js security upgrade in the `cp-security-upgrade` worktree (see bottom).

**Last updated:** 2026-12-07 (translation finished + full gate green)
**Task:** Make the entire `admin-frontend` app bilingual — **es-MX primary / en secondary**.
**Scope (confirmed with user):** Admin + Staff — every screen.
**Sequencing (confirmed):** Frame first, then pages, module-by-module, verifying between passes.

> Repo is left in a **compiling state**: `npx tsc --noEmit` is clean (exit 0) as of this save.
> Continue from the **"Remaining work"** list below.

---

## How the i18n system works (patterns to follow — do NOT reinvent)

- **Dictionary:** `src/lib/messages.ts` — one big `DICT = { es: {...}, en: {...} } as const`.
  - `t(locale, key, vars?)` → interpolates `{var}` placeholders.
  - `tOptional(locale, key)` → returns `string | null` for dynamic keys (e.g. `status.${value}`).
  - `MessageKey` = `keyof DICT["es"]`. **es and en MUST have identical key sets** or the whole file red-errors.
  - **en strings are kept byte-identical to the original hardcoded English** (so existing tests pass unchanged). Match originals exactly, including ellipsis glyph `…` vs `...` (they differ per file — copy the original).
- **Locale plumbing:** `src/lib/locale.ts` (cookie `locale`, `DEFAULT_LOCALE="es"`, `acceptLanguage`), `src/lib/use-locale.ts` (`useLocale()` reactive hook), `src/components/locale-toggle.tsx` (ES/EN toggle, invalidates queries).
- **API:** `src/lib/api.ts` already sends `Accept-Language` (es-MX/en) so DB-sourced names/labels come back localized; the toggle invalidates queries to refetch.
- **Per client-component page:** add `const locale = useLocale();` + `import { t } from "@/lib/messages"; import { useLocale } from "@/lib/use-locale";` and replace every hardcoded string with `t(locale, "...")`.
- **Zod schemas:** convert `const schema = z.object({... "English msg" ...})` into a factory `function makeXSchema(locale: Locale) {...}` returning the object with `t(locale, "x.err....")` messages, then in the component `const schema = useMemo(() => makeXSchema(locale), [locale])`.
- **DataTable** takes `noun` (localized singular) + `nounPlural` (localized plural). Pattern: `noun={locale === "es" ? "cliente" : "customer"} nounPlural={locale === "es" ? "clientes" : "customers"}`.
- **Module-level column arrays / helper components** can't call `useLocale()`. Convert them to builders: `const fooColumns = (locale: Locale): Column<T>[] => [...]` and call `fooColumns(locale)`; or add a `locale: Locale` prop to the sub-component and pass it from the parent.
- **Spanish gender trap:** for generic/reused strings (e.g. RuleCrud), use gender-neutral Spanish ("Agregar", "Se creó correctamente.", "Falta {label}.") rather than participles that must agree.
- **Language-specific content placeholders** (e.g. a Spanish example in the "Spanish" field) stay **literal**, not localized by UI locale.
- **Currency stays MXN** always. Dates: `toLocaleDateString(locale === "es" ? "es-MX" : "en-US")` where pages format inline.

---

## DONE & verified (tsc clean; tests green where they exist)

**Infrastructure**
- `src/lib/messages.ts`, `src/lib/locale.ts`, `src/lib/use-locale.ts`, `src/components/locale-toggle.tsx`
- `src/lib/api.ts` (Accept-Language), `src/components/nav-config.ts` (`labelKey`)
- `src/components/app-shell.tsx`, `mobile-nav.tsx`, `(admin)/layout.tsx`, `(staff)/layout.tsx`
- `src/components/auth/login-form.tsx`
- Shared: `status-badge.tsx`, `confirm-dialog.tsx`, `form-dialog.tsx`, `data-table.tsx` (nounPlural)
- Test harness: `src/test/setup.ts` pins `locale=en`; `src/test/staff-layout.test.tsx` wraps in QueryClientProvider

**Admin pages**
- dashboard `(admin)/admin/page.tsx` ✅
- settings `(admin)/admin/settings/page.tsx` ✅
- categories `(admin)/admin/categories/page.tsx` ✅ (test green)
- users `(admin)/admin/users/page.tsx` ✅ (test green)
- packages `(admin)/admin/packages/page.tsx` ✅ (test green — `pkg.*` keys)
- services `(admin)/admin/services/page.tsx` ✅ (test green — `svc.*` keys; sub-components IncludedListField/ProcessStepsField take `locale`)
- calculator `(admin)/admin/calculator/page.tsx` ✅ (`calc.*` keys; columns are builders; QuoteSettings/EstimatePreview take `locale`)
- quotations `(admin)/admin/quotations/page.tsx` ✅ (12 tests green — `quote.*` keys)
- documents `(admin)/admin/documents/page.tsx` ✅ (`doc.*` keys)
- customers `(admin)/admin/customers/page.tsx` ✅ (`cust.*` keys; ApproveDialog/ReassignDialog take `locale`)
- analytics `(admin)/admin/analytics/page.tsx` ✅ (`an.*` keys; ChartCard/CategoryBars take `locale`; `humanizeStatus(value, locale)`)
- homepage `(admin)/admin/homepage/page.tsx` ✅ (`hp.*` keys; SettingsCard/SlideDialog take `locale`; ctaHelp via dangerouslySetInnerHTML for `<code>`)
- content `(admin)/admin/content/page.tsx` ✅ (`ct.*` keys; ContentCard/HistoryDialog take `locale`)

**→ ALL ADMIN PAGES COMPLETE (2026-12-07). Next: staff pages.**

**Shared libs/components updated for i18n**
- `src/lib/quotation-status.ts` — `statusLabel(status, locale)` + `transitionLabel(to, locale)` now REQUIRE a locale arg (uses `status.*` + `quote.act.*` keys).
- `src/components/pricing/rule-crud.tsx` — now requires `locale: Locale` and `nounPlural: string` props; chrome localized via `rule.*` keys.

---

## REMAINING WORK (start here tomorrow)

### Admin pages — ALL DONE ✅

### Staff pages — ALL DONE ✅ (2026-12-07)
- oversight (`staff.oversight.*`, server component via `getServerLocale`), customers (`staff.*`), quotations (`staff.q.*`),
  documents queue (`sdoc.*`), customers/[id] (`scust.*`), documents/[id] (`sd.*` incl. keyed PHASE_ACTION_LABEL/KIND_LABEL/DOC_STATUS_ACTION maps). layout.tsx was already done.

### Feature components — ALL DONE ✅ (2026-12-07)
- document-drawer (`dd.*` + keyed TRANSITION_LABEL/KIND_LABEL, `statusWord` helper, RejectForm takes `locale`),
  requirements-editor (`req.*`, `makeRequirementSchema(locale)`), upload-panel (`up.*`), phase-progress (`pp.*`, now `"use client"`),
  hero-preview (`hpv.*`), pricing/rule-crud (done earlier).

### System pages — ALL DONE ✅ (2026-12-07)
- `src/app/403/page.tsx`, `not-found.tsx` (server, `getServerLocale`); `error.tsx`, `global-error.tsx`, `loading.tsx` (client, `useLocale`);
  `src/app/staff/page.tsx` (staff dashboard). Keys under `sys.*`. app-shell/mobile-nav nav landmark aria-labels → `shell.mainNav`/`shell.mobileNav`.
- Intentionally left literal: per-language content-example placeholders (services "whats included", settings banner En/Es examples, example email).

**→ TRANSLATION COMPLETE. Gate: tsc ✅ clean, lint ✅ 0 errors (2 pre-existing homepage warnings). Full `vitest run` + `npm run build` are the remaining confirmation.**

### Final gate (run ONE chain at a time — machine is RAM/disk constrained; see caveats)
```
npx tsc --noEmit
npm run lint
npm test            # vitest; run subsets via ./node_modules/.bin/vitest run <file> to avoid npm cache writes
npm run build       # only when dev server is stopped; see CLAUDE.md (.next shared)
npm run format      # Prettier; run twice if format:check still complains
```

---

## Verification caveats learned this session
- Prefer `./node_modules/.bin/vitest run <testfile>` over `npx vitest` (npx writes to npm cache; C: has run out of space before — `npm cache clean --force` reclaimed ~2.4 GB).
- `tsc`/`vitest` sometimes exceed the 120s tool timeout and finish in the background — wait for the task-completion notification, then read the output file.
- **New-diagnostics warnings fire mid-edit** when only the `es` block of a new key set is added and the `en` block isn't yet — they clear once both blocks are in. Always confirm with a real `tsc` run, not the inline diagnostic.
- Do NOT run `npm run build` while the Next dev server is up (shared `.next`). If build dies with "JavaScript heap out of memory": `NODE_OPTIONS=--max-old-space-size=3072`.
- Dev servers were reaped for low memory earlier; do NOT restart them unless the user asks.

---

## SEPARATE pending task (unrelated to i18n) — Next.js security upgrade
- Staged in isolated worktree `E:\ConstructionWebsite\cp-security-upgrade` (customer-portal, Next 16.4.3→16.4.6).
- `next.config.ts` has `experimental: { agentUpgrade: "security" }`; `package.json` pins `"next": "16.4.6"`.
- TODO when RAM/disk free: run build-verify in the worktree, then report telemetry:
  `npx --yes next@16.5.0-canary.72 internal report-agent-upgrade cd35bf42-8549-4724-9cb2-993b97c7f011 success|failure`
  (telemetry must NOT include project details or error text). Leave changes unmerged for user review.

---

## Key namespaces already defined in messages.ts (reuse before adding new ones)
`common.*`, `table.*`, `confirm.*`, `form.*`, `status.*` (incl. all 8 quotation statuses), `shell.*`, `role.*`,
`nav.admin.*`, `nav.staff.*`, `login.*`, `dash.*`, `settings.*`, `field.*`, `cat.*`, `users.*`,
`pkg.*`, `svc.*`, `rule.*`, `calc.*`, `quote.*` (+ `quote.act.*`), `doc.*`, `cust.*`.
