"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DataTable, type Column } from "@/components/data-table";
import { FormDialog } from "@/components/form-dialog";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { apiRequest, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { formatMoney } from "@/lib/format";
import { t, type Locale } from "@/lib/messages";
import type { Category, Package, Service } from "@/lib/types";
import { useListQuery } from "@/lib/use-list-query";
import { useLocale } from "@/lib/use-locale";
import { uploadWithProgress } from "@/lib/upload";

// The API serves package images at `/api/public/catalog/images/...` on the API origin (local
// mode) or as an absolute S3 URL. Resolve a path against the API origin; use an absolute URL
// as-is so the admin preview loads either way.
const API_ORIGIN = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api").replace(
  /\/api\/?$/,
  "",
);
function resolveImageUrl(url?: string | null): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_ORIGIN}${url.startsWith("/") ? "" : "/"}${url}`;
}

// Mirrors the server's PackageSchema bounds so a bad value is caught before the round
// trip; the server still validates, and its field errors land inline via FormDialog.
// isActive is deliberately absent — retiring is the separate Deactivate action.
function makePackageSchema(locale: Locale) {
  return z.object({
    categoryId: z.string().uuid(t(locale, "pkg.err.categoryRequired")),
    nameEn: z
      .string()
      .trim()
      .min(1, t(locale, "pkg.err.nameEnRequired"))
      .max(150, t(locale, "pkg.err.nameTooLong")),
    nameEs: z
      .string()
      .trim()
      .min(1, t(locale, "pkg.err.nameEsRequired"))
      .max(150, t(locale, "pkg.err.nameTooLong")),
    type: z
      .string()
      .trim()
      .min(1, t(locale, "pkg.err.typeRequired"))
      .max(50, t(locale, "pkg.err.typeTooLong")),
    price: z
      .number({ message: t(locale, "pkg.err.priceNaN") })
      .min(0, t(locale, "pkg.err.priceNeg"))
      .max(999999999.99, t(locale, "pkg.err.priceMax")),
    durationDays: z
      .number({ message: t(locale, "pkg.err.durationNaN") })
      .int(t(locale, "pkg.err.durationInt"))
      .min(1, t(locale, "pkg.err.durationMin"))
      .max(3650, t(locale, "pkg.err.durationMax")),
    descriptionEn: z.string().trim().max(2000, t(locale, "pkg.err.descTooLong")),
    descriptionEs: z.string().trim().max(2000, t(locale, "pkg.err.descTooLong")),
    sortOrder: z
      .number({ message: t(locale, "pkg.err.sortNaN") })
      .int(t(locale, "pkg.err.sortInt"))
      .min(0, t(locale, "pkg.err.sortNeg"))
      .max(100000, t(locale, "pkg.err.sortMax")),
    isFeatured: z.boolean(),
    serviceIds: z.array(z.string().uuid()).max(100, t(locale, "pkg.err.serviceMax")),
  });
}

type PackageFormValues = z.infer<ReturnType<typeof makePackageSchema>>;

const EMPTY_FORM: PackageFormValues = {
  categoryId: "",
  nameEn: "",
  nameEs: "",
  type: "",
  price: 0,
  durationDays: 30,
  descriptionEn: "",
  descriptionEs: "",
  sortOrder: 0,
  isFeatured: false,
  serviceIds: [],
};

function toFormValues(pkg: Package): PackageFormValues {
  return {
    categoryId: pkg.categoryId ?? "",
    nameEn: pkg.nameEn ?? pkg.name,
    nameEs: pkg.nameEs ?? pkg.name,
    type: pkg.type,
    price: pkg.price,
    durationDays: pkg.durationDays,
    descriptionEn: pkg.descriptionEn ?? pkg.description ?? "",
    descriptionEs: pkg.descriptionEs ?? "",
    sortOrder: pkg.sortOrder,
    isFeatured: pkg.isFeatured,
    serviceIds: pkg.services.map((service) => service.id),
  };
}

function nullIfBlank(value: string): string | null {
  return value.trim() ? value.trim() : null;
}

export default function AdminPackagesPage() {
  const client = useQueryClient();
  const locale = useLocale();
  const packageFormSchema = useMemo(() => makePackageSchema(locale), [locale]);
  const { session } = useAuth();
  const token = session?.accessToken ?? null;
  const [editing, setEditing] = useState<Package | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [statusTarget, setStatusTarget] = useState<Package | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Package | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  // A bare array with neither pagination nor sort server-side, so client mode: fetch once,
  // sort name/price in memory.
  const list = useListQuery<Package>({
    key: "admin-packages",
    path: "/admin/packages",
    mode: "client",
    clientFilter: categoryFilter === "all" ? undefined : (row) => row.categoryId === categoryFilter,
    clientFilterKey: categoryFilter,
  });

  // Only active services can be attached — the API rejects inactive ids with a 400 — so
  // the picker never offers one that would bounce the whole save.
  const services = useQuery({
    queryKey: ["admin-services", "active"],
    queryFn: () => apiRequest<Service[]>("/admin/services?isActive=true"),
  });

  const categories = useQuery({
    queryKey: ["admin-categories"],
    queryFn: () => apiRequest<Category[]>("/admin/categories"),
  });
  const categoryName = (id: string | null | undefined) =>
    categories.data?.find((c) => c.id === id)?.nameEn ?? "—";
  const activeCategories = (categories.data ?? []).filter((c) => c.isActive);
  const hasCategories = (categories.data ?? []).length > 0;

  const form = useForm<PackageFormValues>({
    resolver: zodResolver(packageFormSchema),
    defaultValues: EMPTY_FORM,
  });

  const save = useMutation({
    mutationFn: (values: PackageFormValues) => {
      // `name` is the backend's canonical unique key; it tracks the English name.
      const body = JSON.stringify({
        name: values.nameEn,
        nameEn: values.nameEn,
        nameEs: values.nameEs,
        type: values.type,
        price: values.price,
        durationDays: values.durationDays,
        serviceIds: values.serviceIds,
        categoryId: values.categoryId,
        description: nullIfBlank(values.descriptionEn),
        descriptionEn: nullIfBlank(values.descriptionEn),
        descriptionEs: nullIfBlank(values.descriptionEs),
        sortOrder: values.sortOrder,
        isFeatured: values.isFeatured,
      });
      return editing
        ? apiRequest<Package>(`/admin/packages/${editing.id}`, { method: "PATCH", body })
        : apiRequest<Package>("/admin/packages", { method: "POST", body });
    },
    onSuccess: () => {
      toast.success(t(locale, editing ? "pkg.toast.updated" : "pkg.toast.created"));
      closeForm();
      void client.invalidateQueries({ queryKey: ["admin-packages"] });
    },
    // No onError: FormDialog renders save.error in place and maps field errors onto fields.
  });

  const setStatus = useMutation({
    mutationFn: ({ pkg, isActive }: { pkg: Package; isActive: boolean }) =>
      apiRequest(`/admin/packages/${pkg.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ isActive }),
      }),
    onSuccess: (_result, variables) => {
      toast.success(t(locale, variables.isActive ? "pkg.toast.restored" : "pkg.toast.retired"));
      setStatusTarget(null);
      void client.invalidateQueries({ queryKey: ["admin-packages"] });
    },
  });

  const remove = useMutation({
    mutationFn: (pkg: Package) => apiRequest(`/admin/packages/${pkg.id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success(t(locale, "pkg.toast.deleted"));
      setDeleteTarget(null);
      void client.invalidateQueries({ queryKey: ["admin-packages"] });
    },
    // No onError: the ConfirmDialog stays open and shows the 409 when subscriptions exist.
  });

  // Image upload targets an existing package (the route needs an id), so it is only offered
  // in the edit dialog. The server returns the updated package, which replaces `editing` so
  // the preview updates without a refetch; the list is invalidated so its rows pick it up too.
  const uploadImage = useMutation({
    mutationFn: (file: File) =>
      uploadWithProgress<Package>({
        path: `/admin/packages/${editing!.id}/image`,
        file,
        field: "image",
        token,
      }),
    onSuccess: (updated) => {
      toast.success(t(locale, "pkg.toast.imageUpdated"));
      setEditing(updated);
      void client.invalidateQueries({ queryKey: ["admin-packages"] });
    },
    onError: (error) => toast.error(errorMessage(error, t(locale, "pkg.toast.imageUploadError"))),
  });

  const removeImage = useMutation({
    mutationFn: () =>
      apiRequest<Package>(`/admin/packages/${editing!.id}/image`, { method: "DELETE" }),
    onSuccess: (updated) => {
      toast.success(t(locale, "pkg.toast.imageRemoved"));
      setEditing(updated);
      void client.invalidateQueries({ queryKey: ["admin-packages"] });
    },
    onError: (error) => toast.error(errorMessage(error, t(locale, "pkg.toast.imageRemoveError"))),
  });

  function openCreate() {
    setEditing(null);
    save.reset();
    form.reset(EMPTY_FORM);
    setShowForm(true);
  }

  function openEdit(pkg: Package) {
    setEditing(pkg);
    save.reset();
    form.reset(toFormValues(pkg));
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditing(null);
    save.reset();
  }

  const columns: Column<Package>[] = [
    {
      id: "name",
      header: t(locale, "common.name"),
      cell: (row) => (
        <>
          <p className="font-medium">{row.nameEn ?? row.name}</p>
          {row.description && (
            <p className="line-clamp-1 text-xs text-muted-foreground">{row.description}</p>
          )}
        </>
      ),
      sortKey: "name",
    },
    {
      id: "category",
      header: t(locale, "pkg.col.category"),
      cell: (row) => categoryName(row.categoryId),
      hideBelow: "md",
    },
    { id: "type", header: t(locale, "pkg.col.type"), cell: (row) => row.type, hideBelow: "md" },
    {
      id: "price",
      header: t(locale, "pkg.col.price"),
      cell: (row) => formatMoney(row.price),
      sortKey: "price",
      align: "right",
    },
    {
      id: "duration",
      header: t(locale, "pkg.col.duration"),
      cell: (row) => t(locale, "pkg.durationCell", { n: row.durationDays }),
      hideBelow: "lg",
    },
    {
      id: "status",
      header: t(locale, "common.status"),
      cell: (row) => (
        <Badge variant={row.isActive ? "secondary" : "outline"}>
          {t(locale, row.isActive ? "common.active" : "pkg.retired")}
        </Badge>
      ),
    },
    {
      id: "services",
      header: t(locale, "pkg.col.services"),
      cell: (row) => row.services.length,
      align: "right",
      hideBelow: "lg",
    },
  ];

  return (
    <div className="p-5 sm:p-8">
      <PageHeader
        eyebrow={t(locale, "cat.eyebrow")}
        title={t(locale, "pkg.title")}
        description={t(locale, "pkg.description")}
        actions={<Button onClick={openCreate}>{t(locale, "pkg.new")}</Button>}
      />

      {hasCategories && (
        <div className="mb-5 flex items-center gap-2">
          <span className="text-sm text-muted-foreground">{t(locale, "pkg.filterCategory")}</span>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-56" aria-label={t(locale, "pkg.filterCategoryAria")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t(locale, "pkg.allCategories")}</SelectItem>
              {(categories.data ?? []).map((category) => (
                <SelectItem key={category.id} value={category.id}>
                  {category.nameEn}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <DataTable
        columns={columns}
        state={list}
        rowKey={(row) => row.id}
        noun={locale === "es" ? "paquete" : "package"}
        nounPlural={locale === "es" ? "paquetes" : "packages"}
        emptyMessage={t(locale, "pkg.empty")}
        actions={(row) => (
          <div className="flex flex-wrap justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => openEdit(row)}>
              {t(locale, "common.edit")}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setStatus.reset();
                setStatusTarget(row);
              }}
            >
              {t(locale, row.isActive ? "common.deactivate" : "pkg.restore")}
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={() => {
                remove.reset();
                setDeleteTarget(row);
              }}
            >
              {t(locale, "common.delete")}
            </Button>
          </div>
        )}
      />

      <FormDialog
        open={showForm}
        onOpenChange={(open) => !open && closeForm()}
        title={t(locale, editing ? "pkg.formTitleEdit" : "pkg.formTitleNew")}
        description={t(locale, "pkg.formDesc")}
        form={form}
        onSubmit={(values) => save.mutate(values)}
        submitLabel={t(locale, editing ? "pkg.submitEdit" : "pkg.submitNew")}
        isPending={save.isPending}
        error={save.error ?? undefined}
      >
        <div className="grid gap-1.5">
          <label className="text-sm font-medium" htmlFor="package-category">
            {t(locale, "pkg.field.category")}
          </label>
          {hasCategories ? (
            <Controller
              control={form.control}
              name="categoryId"
              render={({ field }) => (
                <Select value={field.value || undefined} onValueChange={field.onChange}>
                  <SelectTrigger id="package-category">
                    <SelectValue placeholder={t(locale, "pkg.selectCategory")} />
                  </SelectTrigger>
                  <SelectContent>
                    {activeCategories.map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.nameEn}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              {t(locale, "pkg.noCategoriesPre")}{" "}
              <Link href="/admin/categories" className="font-medium text-primary underline">
                {t(locale, "pkg.createCategoryFirst")}
              </Link>
              .
            </p>
          )}
          {form.formState.errors.categoryId && (
            <span className="text-xs text-destructive">
              {form.formState.errors.categoryId.message}
            </span>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <label className="text-sm font-medium" htmlFor="package-name-en">
              {t(locale, "field.nameEn")}
            </label>
            <Input id="package-name-en" {...form.register("nameEn")} />
            {form.formState.errors.nameEn && (
              <span className="text-xs text-destructive">{form.formState.errors.nameEn.message}</span>
            )}
          </div>
          <div className="grid gap-1.5">
            <label className="text-sm font-medium" htmlFor="package-name-es">
              {t(locale, "field.nameEs")}
            </label>
            <Input id="package-name-es" {...form.register("nameEs")} />
            {form.formState.errors.nameEs && (
              <span className="text-xs text-destructive">{form.formState.errors.nameEs.message}</span>
            )}
          </div>
        </div>

        <div className="grid gap-1.5">
          <label className="text-sm font-medium" htmlFor="package-type">
            {t(locale, "pkg.field.type")}
          </label>
          <Input id="package-type" placeholder={t(locale, "pkg.typePlaceholder")} {...form.register("type")} />
          {form.formState.errors.type && (
            <span className="text-xs text-destructive">{form.formState.errors.type.message}</span>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <label className="text-sm font-medium" htmlFor="package-price">
              {t(locale, "pkg.field.price")}
            </label>
            <Input
              id="package-price"
              type="number"
              step="0.01"
              min="0"
              {...form.register("price", { valueAsNumber: true })}
            />
            {form.formState.errors.price && (
              <span className="text-xs text-destructive">{form.formState.errors.price.message}</span>
            )}
          </div>
          <div className="grid gap-1.5">
            <label className="text-sm font-medium" htmlFor="package-duration">
              {t(locale, "pkg.field.duration")}
            </label>
            <Input
              id="package-duration"
              type="number"
              min="1"
              step="1"
              {...form.register("durationDays", { valueAsNumber: true })}
            />
            {form.formState.errors.durationDays && (
              <span className="text-xs text-destructive">
                {form.formState.errors.durationDays.message}
              </span>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <label className="text-sm font-medium" htmlFor="package-desc-en">
              {t(locale, "field.descEn")}
            </label>
            <Textarea id="package-desc-en" rows={2} {...form.register("descriptionEn")} />
          </div>
          <div className="grid gap-1.5">
            <label className="text-sm font-medium" htmlFor="package-desc-es">
              {t(locale, "field.descEs")}
            </label>
            <Textarea id="package-desc-es" rows={2} {...form.register("descriptionEs")} />
          </div>
        </div>

        <div className="grid gap-1.5">
          <span className="text-sm font-medium">{t(locale, "pkg.field.services")}</span>
          <Controller
            control={form.control}
            name="serviceIds"
            render={({ field }) => (
              <div className="max-h-44 overflow-y-auto rounded-md border border-border p-3">
                {services.isLoading && (
                  <p className="text-sm text-muted-foreground">{t(locale, "pkg.servicesLoading")}</p>
                )}
                {services.isError && (
                  <p className="text-sm text-destructive">{t(locale, "pkg.servicesError")}</p>
                )}
                {services.data && services.data.length === 0 && (
                  <p className="text-sm text-muted-foreground">{t(locale, "pkg.servicesEmpty")}</p>
                )}
                <div className="grid gap-2">
                  {services.data?.map((service) => {
                    const checked = field.value.includes(service.id);
                    return (
                      <label
                        key={service.id}
                        className="flex items-center gap-2 text-sm"
                        htmlFor={`service-${service.id}`}
                      >
                        <Checkbox
                          id={`service-${service.id}`}
                          checked={checked}
                          onCheckedChange={(next) =>
                            field.onChange(
                              next
                                ? [...field.value, service.id]
                                : field.value.filter((id) => id !== service.id),
                            )
                          }
                        />
                        {service.nameEn ?? service.name}
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          />
          {form.formState.errors.serviceIds && (
            <span className="text-xs text-destructive">
              {form.formState.errors.serviceIds.message}
            </span>
          )}
        </div>

        <div className="grid gap-1.5">
          <span className="text-sm font-medium">{t(locale, "pkg.image")}</span>
          {editing ? (
            <div className="rounded-md border border-border p-3">
              {resolveImageUrl(editing.imageUrl) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={resolveImageUrl(editing.imageUrl)!}
                  alt=""
                  className="mb-3 h-32 w-full rounded object-cover"
                />
              ) : (
                <p className="mb-3 text-sm text-muted-foreground">{t(locale, "pkg.imageNone")}</p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium hover:bg-muted">
                  {uploadImage.isPending
                    ? t(locale, "pkg.imageUploading")
                    : editing.imageUrl
                      ? t(locale, "pkg.imageReplace")
                      : t(locale, "pkg.imageUpload")}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    disabled={uploadImage.isPending}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) uploadImage.mutate(file);
                      e.target.value = "";
                    }}
                  />
                </label>
                {editing.imageUrl && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={removeImage.isPending}
                    onClick={() => removeImage.mutate()}
                  >
                    {removeImage.isPending ? t(locale, "pkg.imageRemoving") : t(locale, "pkg.imageRemove")}
                  </Button>
                )}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{t(locale, "pkg.imageHint")}</p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{t(locale, "pkg.imageSaveFirst")}</p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <label className="text-sm font-medium" htmlFor="package-sort">
              {t(locale, "field.sortOrder")}
            </label>
            <Input
              id="package-sort"
              type="number"
              min="0"
              step="1"
              {...form.register("sortOrder", { valueAsNumber: true })}
            />
            {form.formState.errors.sortOrder && (
              <span className="text-xs text-destructive">
                {form.formState.errors.sortOrder.message}
              </span>
            )}
          </div>
          <div className="flex items-end">
            <Controller
              control={form.control}
              name="isFeatured"
              render={({ field }) => (
                <label
                  className="flex items-center gap-2 text-sm font-medium"
                  htmlFor="package-featured"
                >
                  <Checkbox
                    id="package-featured"
                    checked={field.value}
                    onCheckedChange={(next) => field.onChange(next === true)}
                  />
                  {t(locale, "pkg.field.featured")}
                </label>
              )}
            />
          </div>
        </div>
      </FormDialog>

      {statusTarget && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setStatusTarget(null)}
          title={t(locale, statusTarget.isActive ? "pkg.retireTitle" : "pkg.restoreTitle")}
          description={
            statusTarget.isActive
              ? t(locale, "pkg.retireDesc", { name: statusTarget.nameEn ?? statusTarget.name })
              : t(locale, "pkg.restoreDesc", { name: statusTarget.nameEn ?? statusTarget.name })
          }
          confirmLabel={t(locale, statusTarget.isActive ? "common.deactivate" : "pkg.restore")}
          variant={statusTarget.isActive ? "destructive" : "default"}
          isPending={setStatus.isPending}
          error={setStatus.error ?? undefined}
          onConfirm={() => setStatus.mutate({ pkg: statusTarget, isActive: !statusTarget.isActive })}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDeleteTarget(null)}
          title={t(locale, "pkg.deleteTitle")}
          description={t(locale, "pkg.deleteDesc", {
            name: deleteTarget.nameEn ?? deleteTarget.name,
          })}
          confirmLabel={t(locale, "pkg.deleteConfirm")}
          variant="destructive"
          isPending={remove.isPending}
          error={remove.error ?? undefined}
          onConfirm={() => remove.mutate(deleteTarget)}
        />
      )}
    </div>
  );
}
