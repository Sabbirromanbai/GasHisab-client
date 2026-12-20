"use client"

import * as React from "react"
import { Package, Pencil, Plus, Trash2, Wrench } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import {
  ApiError,
  createBrand,
  createCylinderSize,
  createProduct,
  fetchBrands,
  fetchCurrentStockAll,
  fetchCylinderSizes,
  fetchProducts,
  formatCount,
  formatTaka,
  clearPersistedIdempotencyAttempt,
  idempotencyKeyForAttempt,
  persistedIdempotencyAttempt,
  poishaToTakaInput,
  recordOpeningStock,
  recordStockAdjustment,
  takaToPoisha,
  updateProduct,
  type CatalogBrand,
  type IdempotencyAttempt,
  type CylinderSize,
  type Product,
} from "@/lib/api"
import { useToast } from "@/components/toast"
import { apiErrorMessage } from "@/lib/errors"
import { useDashboardLanguage, type Lang } from "./language"
import type { DashboardDictionary } from "./i18n"
import { ConfirmDialog } from "./admin-bits"
import {
  BTN_DANGER,
  BTN_PRIMARY,
  BTN_SECONDARY,
  CARD_SHADOW,
  EmptyState,
  ErrorState,
  Field,
  INPUT_CLASS,
  PageHeader,
  Pagination,
  productLabel,
  PartialNotice,
  SELECT_CLASS,
  Sheet,
  SkeletonRows,
  StatusBadge,
  useApiData,
} from "./ui-bits"
import { BrandLogo } from "./brand-logo"

const NEW_OPTION = "__new__"

/**
 * Common Bangladesh LPG brands, preloaded as one-tap chips so a dealer
 * never has to type (or misspell) a brand he sells every day. A chip
 * picks the matching catalog brand when it already exists, otherwise
 * it prefills the "new brand" fields — a custom brand is still allowed.
 */
const COMMON_BRANDS: { nameEn: string; nameBn: string }[] = [
  { nameEn: "Beximco", nameBn: "বেক্সিমকো" },
  { nameEn: "Bashundhara", nameBn: "বসুন্ধরা" },
  { nameEn: "Jamuna", nameBn: "যমুনা" },
  { nameEn: "Omera", nameBn: "ওমেরা" },
  { nameEn: "Totalgaz", nameBn: "টোটালগ্যাজ" },
  { nameEn: "Petromax", nameBn: "পেট্রোম্যাক্স" },
  { nameEn: "BM", nameBn: "বিএম" },
  { nameEn: "Fresh", nameBn: "ফ্রেশ" },
]

/** Common cylinder sizes (kg) — 12kg first, it is the dealer's main size. */
const COMMON_SIZES_KG = [12, 5.5, 15, 20, 25, 30, 33, 35, 45]

/** Bangla-first price labels, English secondary — same in both UI languages. */
const BUY_PRICE_LABEL = "কেনা দাম (Buy price, each)"
const SELL_PRICE_LABEL = "বিক্রির দাম (Sell price, each)"

/** "Jamuna LPG!" → "jamuna-lpg" — the stable lowercase code the API stores. */
function slugifyCode(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

/** 12000 → "12", 5500 → "5.5" (kg text for labels, SKUs and size codes). */
function kgText(grams: number): string {
  return String(grams / 1000)
}

function brandDisplayName(brand: CatalogBrand, lang: Lang): string {
  return lang === "bn" && brand.nameBn ? brand.nameBn : brand.nameEn
}

function sizeDisplayLabel(size: CylinderSize, lang: Lang): string {
  return lang === "bn" && size.labelBn ? size.labelBn : size.labelEn
}

/**
 * The one message a failed product save shows — INLINE in the form,
 * never also as a toast (the old code did both, so one failed save
 * appeared two or three times at once, in raw backend English).
 * Duplicate writes get the product-specific wording: the backend
 * answers them either as DUPLICATE_PRODUCT (its own catalog guard) or
 * as CONFLICT (HTTP 409 — a unique index rejected the write). Every
 * other error goes through the shared localizer (apiErrorMessage).
 */
function productFormErrorMessage(error: unknown, t: DashboardDictionary): string {
  if (
    error instanceof ApiError &&
    (error.code === "DUPLICATE_PRODUCT" || error.code === "CONFLICT")
  ) {
    return t.pages.products.duplicateError
  }
  return apiErrorMessage(error, t, t.pages.products.formErrorFallback)
}

/**
 * Brand colours — the SAME fixed palette as the Stock page (kept in sync
 * by hand): well-known Bangladesh LPG brands get a fixed distinct colour
 * each; any other brand falls back to a stable hash of its code, so the
 * same brand shows the same colour on both pages. Keyed on the product's
 * brand code — the string the Stock page keys on too. Presentation only.
 */
const BRAND_PALETTE = [
  "bg-emerald-600/10 text-emerald-700 ring-emerald-600/30 dark:bg-emerald-400/10 dark:text-emerald-300 dark:ring-emerald-400/30",
  "bg-amber-500/15 text-amber-800 ring-amber-500/40 dark:bg-amber-400/10 dark:text-amber-300 dark:ring-amber-400/30",
  "bg-sky-600/10 text-sky-700 ring-sky-600/30 dark:bg-sky-400/10 dark:text-sky-300 dark:ring-sky-400/30",
  "bg-rose-600/10 text-rose-700 ring-rose-600/30 dark:bg-rose-400/10 dark:text-rose-300 dark:ring-rose-400/30",
  "bg-violet-600/10 text-violet-700 ring-violet-600/30 dark:bg-violet-400/10 dark:text-violet-300 dark:ring-violet-400/30",
  "bg-teal-600/10 text-teal-700 ring-teal-600/30 dark:bg-teal-400/10 dark:text-teal-300 dark:ring-teal-400/30",
  "bg-orange-600/10 text-orange-700 ring-orange-600/30 dark:bg-orange-400/10 dark:text-orange-300 dark:ring-orange-400/30",
  "bg-indigo-600/10 text-indigo-700 ring-indigo-600/30 dark:bg-indigo-400/10 dark:text-indigo-300 dark:ring-indigo-400/30",
  "bg-lime-600/10 text-lime-700 ring-lime-600/30 dark:bg-lime-400/10 dark:text-lime-300 dark:ring-lime-400/30",
  "bg-cyan-600/10 text-cyan-700 ring-cyan-600/30 dark:bg-cyan-400/10 dark:text-cyan-300 dark:ring-cyan-400/30",
]

/** Fixed palette slot per well-known brand, matched by keyword. */
const BRAND_FIXED_SLOTS: { keyword: string; slot: number }[] = [
  { keyword: "jamuna", slot: 0 },
  { keyword: "beximco", slot: 1 },
  { keyword: "omera", slot: 2 },
  { keyword: "bashundhara", slot: 3 },
  { keyword: "laugfs", slot: 4 },
  { keyword: "navana", slot: 5 },
  { keyword: "total", slot: 7 },
  { keyword: "fresh", slot: 8 },
  { keyword: "petromax", slot: 9 },
]

function brandChipClass(brand: string) {
  const name = brand.toLowerCase()
  for (const { keyword, slot } of BRAND_FIXED_SLOTS) {
    if (name.includes(keyword)) return BRAND_PALETTE[slot]
  }
  // "BM" (BM LP Gas / BM Energy) as a standalone word, not a substring.
  if (/(^|[^a-z])bm([^a-z]|$)/.test(name)) return BRAND_PALETTE[6]
  let hash = 0
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  return BRAND_PALETTE[hash % BRAND_PALETTE.length]
}

/**
 * Products — the dealer's catalog setup. A product is a brand + a
 * cylinder size + the dealer's own prices; brands and sizes are picked
 * from the shared + own lists, or created inline (the backend forces
 * tenant-created entries to scope "business"). Sales, purchases, stock
 * and refill all read this list, so a fresh business starts here.
 */
export function ProductsPage() {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const [formOpen, setFormOpen] = React.useState(false)
  const [accessoryFormOpen, setAccessoryFormOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Product | null>(null)
  const [deleting, setDeleting] = React.useState<Product | null>(null)
  const [deleteBusy, setDeleteBusy] = React.useState(false)
  const [cylinderPage, setCylinderPage] = React.useState(1)
  const [accessoryPage, setAccessoryPage] = React.useState(1)

  const [refreshing, setRefreshing] = React.useState(false)
  const { data, error, loading, reload: reloadRaw } = useApiData(
    async (signal) => {
      const [productsResult, brandsResult, sizesResult, stockResult] = await Promise.allSettled([
        fetchProducts(signal),
        fetchBrands(signal),
        fetchCylinderSizes(signal),
        fetchCurrentStockAll(signal),
      ])
      // The product list is the page's reason to exist — its failure is
      // the full error state. Brands/sizes only feed the create form, so
      // their failure degrades to a partial notice instead.
      if (productsResult.status === "rejected") throw productsResult.reason
      return {
        products: productsResult.value,
        brands: brandsResult.status === "fulfilled" ? brandsResult.value : [],
        sizes: sizesResult.status === "fulfilled" ? sizesResult.value : [],
        stockRows: stockResult.status === "fulfilled" ? stockResult.value.rows : [],
        partial:
          brandsResult.status === "rejected" ||
          sizesResult.status === "rejected" ||
          stockResult.status === "rejected",
      }
    },
    []
  )

  // After a save the old list stays on screen until the refetch lands
  // (useApiData keeps previous data). Show a loading state instead of
  // a stale/empty list so the dealer never thinks the save was lost.
  React.useEffect(() => {
    if (data || error) setRefreshing(false)
  }, [data, error])
  const reload = React.useCallback(() => {
    setRefreshing(true)
    reloadRaw()
  }, [reloadRaw])

  const brandById = React.useMemo(() => {
    const map = new Map<string, CatalogBrand>()
    for (const brand of data?.brands ?? []) map.set(brand._id, brand)
    return map
  }, [data])

  const sizeById = React.useMemo(() => {
    const map = new Map<string, CylinderSize>()
    for (const size of data?.sizes ?? []) map.set(size._id, size)
    return map
  }, [data])

  // Deleted products are PATCHed to "inactive" (the catalog has no hard
  // delete) — the catalog list shows active products only, matching the
  // sales / purchases / refill pickers, which all filter to active too.
  const visibleProducts = React.useMemo(
    () => (data?.products ?? []).filter((product) => product.status === "active"),
    [data]
  )
  const cylinders = visibleProducts.filter((product) => product.kind !== "accessory")
  const accessories = visibleProducts.filter((product) => product.kind === "accessory")
  // Each section paginates (20/page) with total + prev/next instead of
  // rendering an unbounded grid; the catalog itself is read in full.
  const PAGE_SIZE = 20
  const cylinderTotalPages = Math.max(1, Math.ceil(cylinders.length / PAGE_SIZE))
  const cylinderPageClamped = Math.min(cylinderPage, cylinderTotalPages)
  const pagedCylinders = cylinders.slice(
    (cylinderPageClamped - 1) * PAGE_SIZE,
    cylinderPageClamped * PAGE_SIZE
  )
  const accessoryTotalPages = Math.max(1, Math.ceil(accessories.length / PAGE_SIZE))
  const accessoryPageClamped = Math.min(accessoryPage, accessoryTotalPages)
  const pagedAccessories = accessories.slice(
    (accessoryPageClamped - 1) * PAGE_SIZE,
    accessoryPageClamped * PAGE_SIZE
  )
  const accessoryStock = React.useMemo(() => {
    const map = new Map<string, number>()
    for (const row of data?.stockRows ?? []) map.set(row.productId, row.accessoryQty ?? 0)
    return map
  }, [data])

  const displayName = (product: Product): string => {
    if (product.kind === "accessory") return productLabel(product, lang)
    const brand = product.brandId ? brandById.get(product.brandId) : undefined
    const size = product.cylinderSizeId ? sizeById.get(product.cylinderSizeId) : undefined
    const brandName = brand
      ? brandDisplayName(brand, lang)
      : (product.brand ?? "").charAt(0).toUpperCase() + (product.brand ?? "").slice(1)
    const sizeLabel = size ? sizeDisplayLabel(size, lang) : `${product.cylinderSizeKg} kg`
    return `${brandName} · ${sizeLabel}`
  }

  const confirmDelete = async () => {
    if (!deleting) return
    setDeleteBusy(true)
    try {
      await updateProduct(deleting._id, { status: "inactive" })
      toast.success(t.pages.products.deletedToast)
      setDeleting(null)
      reload()
    } catch {
      toast.error(t.pages.products.deleteFailedToast)
    } finally {
      setDeleteBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.pages.products.heading}
        sub={t.pages.products.sub}
        action={
          data ? (
            <span className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setAccessoryFormOpen(true)} className={BTN_SECONDARY}>
                <Wrench className="size-4" aria-hidden="true" />
                {t.pages.products.addAccessoryButton}
              </button>
              <button type="button" onClick={() => setFormOpen(true)} className={BTN_PRIMARY}>
                <Plus className="size-4" aria-hidden="true" />
                {t.pages.products.addButton}
              </button>
            </span>
          ) : undefined
        }
      />

      {(loading || refreshing) && <SkeletonRows rows={2} />}
      {error && <ErrorState onRetry={reload} />}
      {data && data.partial && <PartialNotice onRetry={reload} />}

      {data && (
        <section className="space-y-4">
          <h2 className="flex items-center gap-2.5 text-lg font-black tracking-tight">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#175c3a] text-white shadow-[0_10px_20px_-10px_rgb(23_92_58/0.8)] dark:bg-green-700">
              <Package className="size-4" aria-hidden="true" />
            </span>
            {t.pages.products.cylindersTitle}
          </h2>
          {cylinders.length === 0 && !refreshing ? (
            <EmptyState
              icon={Package}
              title={t.pages.products.emptyTitle}
              body={t.pages.products.emptyBody}
              action={
                <button type="button" onClick={() => setFormOpen(true)} className={BTN_PRIMARY}>
                  <Plus className="size-4" aria-hidden="true" />
                  {t.pages.products.addButton}
                </button>
              }
            />
          ) : (
            <>
            <div className="grid gap-4 md:grid-cols-2">
              {pagedCylinders.map((product, i) => (
                <ProductCard
                  key={product._id}
                  product={product}
                  index={i}
                  brand={product.brandId ? brandById.get(product.brandId) : undefined}
                  size={product.cylinderSizeId ? sizeById.get(product.cylinderSizeId) : undefined}
                  onEdit={() => setEditing(product)}
                  onDelete={() => setDeleting(product)}
                />
              ))}
            </div>
            <Pagination
              page={cylinderPageClamped}
              totalPages={cylinderTotalPages}
              total={cylinders.length}
              showing={pagedCylinders.length}
              onPage={setCylinderPage}
            />
            </>
          )}
        </section>
      )}

      {data && (
        <section className="space-y-4">
          <div>
            <h2 className="flex items-center gap-2.5 text-lg font-black tracking-tight">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#e9a13b] text-white shadow-[0_10px_20px_-10px_rgb(233_161_59/0.9)]">
                <Wrench className="size-4" aria-hidden="true" />
              </span>
              {t.pages.products.accessoriesTitle}
            </h2>
            <p className="mt-1.5 pl-[42px] text-sm text-muted-foreground">
              {t.pages.products.accessoriesSub}
            </p>
          </div>
          {accessories.length === 0 && !refreshing ? (
            <EmptyState
              icon={Wrench}
              title={t.pages.products.accessoryEmptyTitle}
              body={t.pages.products.accessoryEmptyBody}
              action={
                <button type="button" onClick={() => setAccessoryFormOpen(true)} className={BTN_PRIMARY}>
                  <Plus className="size-4" aria-hidden="true" />
                  {t.pages.products.addAccessoryButton}
                </button>
              }
            />
          ) : (
            <>
            <div className="grid gap-4 md:grid-cols-2">
              {pagedAccessories.map((product, i) => (
                <AccessoryCard
                  key={product._id}
                  product={product}
                  index={i}
                  stockQty={accessoryStock.get(product._id) ?? 0}
                  onEdit={() => setEditing(product)}
                  onDelete={() => setDeleting(product)}
                  onStockChanged={reload}
                />
              ))}
            </div>
            <Pagination
              page={accessoryPageClamped}
              totalPages={accessoryTotalPages}
              total={accessories.length}
              showing={pagedAccessories.length}
              onPage={setAccessoryPage}
            />
            </>
          )}
        </section>
      )}

      {data && (
        <Sheet open={formOpen} title={t.pages.products.formTitle} onClose={() => setFormOpen(false)}>
          <ProductForm
            brands={data.brands}
            sizes={data.sizes}
            onDone={() => {
              setFormOpen(false)
              reload()
            }}
            onListsChanged={reload}
          />
        </Sheet>
      )}

      {data && (
        <Sheet
          open={accessoryFormOpen}
          title={t.pages.products.accessoryFormTitle}
          onClose={() => setAccessoryFormOpen(false)}
        >
          <AccessoryForm
            onDone={() => {
              setAccessoryFormOpen(false)
              reload()
            }}
          />
        </Sheet>
      )}

      {editing && editing.kind === "accessory" && (
        <Sheet open title={t.pages.products.accessoryEditTitle} onClose={() => setEditing(null)}>
          <AccessoryForm
            key={editing._id}
            product={editing}
            onDone={() => {
              setEditing(null)
              reload()
            }}
          />
        </Sheet>
      )}

      {editing && editing.kind !== "accessory" && (
        <Sheet
          open
          title={t.pages.products.editTitle}
          onClose={() => setEditing(null)}
        >
          <ProductEditForm
            key={editing._id}
            product={editing}
            brand={editing.brandId ? brandById.get(editing.brandId) : undefined}
            size={editing.cylinderSizeId ? sizeById.get(editing.cylinderSizeId) : undefined}
            onDone={() => {
              setEditing(null)
              reload()
            }}
          />
        </Sheet>
      )}

      <ConfirmDialog
        open={deleting !== null}
        title={t.pages.products.deleteConfirmTitle}
        body={
          deleting
            ? deleting.kind === "accessory"
              ? t.pages.products.accessoryDeleteConfirmBody(displayName(deleting))
              : t.pages.products.deleteConfirmBody(displayName(deleting))
            : undefined
        }
        confirmLabel={t.pages.products.deleteButton}
        danger
        busy={deleteBusy}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  )
}

function ProductCard({
  product,
  index,
  brand,
  size,
  onEdit,
  onDelete,
}: {
  product: Product
  index: number
  brand?: CatalogBrand
  size?: CylinderSize
  onEdit: () => void
  onDelete: () => void
}) {
  const { lang, t } = useDashboardLanguage()
  const brandName = brand
    ? brandDisplayName(brand, lang)
    : (product.brand ?? "").charAt(0).toUpperCase() + (product.brand ?? "").slice(1)
  const sizeLabel = size ? sizeDisplayLabel(size, lang) : `${product.cylinderSizeKg} kg`
  const margin = product.sellingPrice - product.purchasePrice
  return (
    <article
      className={cn(
        "ghd-rise ghd-product-card rounded-2xl border border-border/70 bg-card p-5",
        CARD_SHADOW
      )}
      style={{ animationDelay: `${Math.min(index, 6) * 70}ms` }}
    >
      {/* Brand band — the brand's own colour (same system as Stock). */}
      <div
        className={cn(
          "flex items-center gap-2 rounded-xl px-3 py-2 ring-1 ring-inset",
          brandChipClass(product.brand ?? "")
        )}
      >
        <BrandLogo brand={product.brand ?? brandName} />
        <h3 className="min-w-0 truncate text-[15px] font-black">{brandName}</h3>
        <span className="shrink-0 text-xs font-bold opacity-80">· {sizeLabel}</span>
        {product.status !== "active" && (
          <span className="ml-auto shrink-0">
            <StatusBadge status={product.status} />
          </span>
        )}
      </div>

      {/* Sell price is the number a dealer quotes all day — it leads. */}
      <div className="mt-4">
        <p className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
          {"বিক্রির দাম · Sell"}
        </p>
        <p className="mt-0.5 text-[26px] leading-8 font-black tabular-nums text-[#175c3a] dark:text-green-300">
          {formatTaka(product.sellingPrice, lang)}
        </p>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
            {"কেনা দাম · Buy"}
          </dt>
          <dd className="mt-0.5 font-black tabular-nums">{formatTaka(product.purchasePrice, lang)}</dd>
        </div>
        <div>
          <dt className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
            {"লাভ · Margin"}
          </dt>
          <dd
            className={cn(
              "mt-0.5 font-black tabular-nums",
              margin < 0 ? "text-[#b3271e] dark:text-red-300" : "text-[#175c3a] dark:text-green-300"
            )}
          >
            {formatTaka(margin, lang)}
          </dd>
        </div>
      </dl>

      {/* Actions — always visible (never hover-only), big touch targets. */}
      <div className="mt-5 flex gap-2 border-t border-dashed border-border pt-4">
        <button type="button" onClick={onEdit} className={cn(BTN_SECONDARY, "flex-1")}>
          <Pencil className="size-4" aria-hidden="true" />
          {t.common.edit}
        </button>
        <button type="button" onClick={onDelete} className={cn(BTN_DANGER, "flex-1")}>
          <Trash2 className="size-4" aria-hidden="true" />
          {t.pages.products.deleteButton}
        </button>
      </div>
    </article>
  )
}

/**
 * Edit mode — prices + SKU only. Brand and size are the product's
 * identity (stock and refill history hang off them), so they are shown
 * as a fixed summary, exactly like the backend's PATCH keeps them
 * unless new references are sent. Prices go through the same
 * takaToPoisha validation as the create form.
 */
function ProductEditForm({
  product,
  brand,
  size,
  onDone,
}: {
  product: Product
  brand?: CatalogBrand
  size?: CylinderSize
  onDone: () => void
}) {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()

  const brandName = brand
    ? brandDisplayName(brand, lang)
    : (product.brand ?? "").charAt(0).toUpperCase() + (product.brand ?? "").slice(1)
  const sizeLabel = size ? sizeDisplayLabel(size, lang) : `${product.cylinderSizeKg} kg`

  const [purchaseTaka, setPurchaseTaka] = React.useState(poishaToTakaInput(product.purchasePrice))
  const [sellingTaka, setSellingTaka] = React.useState(poishaToTakaInput(product.sellingPrice))
  const [busy, setBusy] = React.useState(false)
  const [formError, setFormError] = React.useState<string | null>(null)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const purchasePrice = takaToPoisha(purchaseTaka)
    const sellingPrice = takaToPoisha(sellingTaka)
    if (purchasePrice === null || sellingPrice === null) {
      setFormError(t.pages.products.formErrorFallback)
      return
    }
    setFormError(null)
    setBusy(true)
    try {
      // SKU is hidden from dealers now — not sent, so any existing
      // value stays untouched in the database.
      await updateProduct(product._id, {
        purchasePrice,
        sellingPrice,
      })
      toast.success(t.pages.products.updatedToast)
      onDone()
    } catch (error) {
      // Inline only, localized — same rule as the create form.
      setFormError(productFormErrorMessage(error, t))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div
        className={cn(
          "flex items-center gap-2 rounded-xl px-3 py-2 ring-1 ring-inset",
          brandChipClass(product.brand ?? "")
        )}
      >
        <BrandLogo brand={product.brand ?? brandName} />
        <span className="min-w-0 truncate text-sm font-black">{brandName}</span>
        <span className="shrink-0 text-xs font-bold opacity-80">· {sizeLabel}</span>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">{t.pages.products.editFixedNote}</p>

      <div className="grid grid-cols-2 gap-3">
        <Field label={BUY_PRICE_LABEL}>
          <input
            className={INPUT_CLASS}
            inputMode="decimal"
            value={purchaseTaka}
            onChange={(event) => setPurchaseTaka(event.target.value)}
            placeholder="1250"
          />
        </Field>
        <Field label={SELL_PRICE_LABEL}>
          <input
            className={INPUT_CLASS}
            inputMode="decimal"
            value={sellingTaka}
            onChange={(event) => setSellingTaka(event.target.value)}
            placeholder="1450"
          />
        </Field>
      </div>

      {formError && (
        <p className="text-sm font-semibold text-[#b3271e] dark:text-red-300">{formError}</p>
      )}
      <button type="submit" disabled={busy} className={cn(BTN_PRIMARY, "w-full")}>
        {busy ? t.common.saving : t.common.save}
      </button>
    </form>
  )
}

function ProductForm({
  brands,
  sizes,
  onDone,
  onListsChanged,
}: {
  brands: CatalogBrand[]
  sizes: CylinderSize[]
  onDone: () => void
  onListsChanged: () => void
}) {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()

  const activeBrands = React.useMemo(
    () => brands.filter((b) => b.status === "active"),
    [brands]
  )
  // 12kg first, then the other common sizes in their usual order,
  // then anything custom by weight.
  const activeSizes = React.useMemo(() => {
    const rank = (grams: number) => {
      const i = COMMON_SIZES_KG.indexOf(grams / 1000)
      return i === -1 ? COMMON_SIZES_KG.length : i
    }
    return sizes
      .filter((s) => s.status === "active")
      .sort((a, b) => rank(a.capacityGrams) - rank(b.capacityGrams) || a.capacityGrams - b.capacityGrams)
  }, [sizes])

  const [brandChoice, setBrandChoice] = React.useState("")
  const [newBrandName, setNewBrandName] = React.useState("")
  const [newBrandNameBn, setNewBrandNameBn] = React.useState("")
  const [sizeChoice, setSizeChoice] = React.useState("")
  const [newSizeKg, setNewSizeKg] = React.useState("")
  const [purchaseTaka, setPurchaseTaka] = React.useState("")
  const [sellingTaka, setSellingTaka] = React.useState("")
  const [openingFull, setOpeningFull] = React.useState("")
  const [openingEmpty, setOpeningEmpty] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [formError, setFormError] = React.useState<string | null>(null)
  const selectedBrand = activeBrands.find((b) => b._id === brandChoice)
  const brandCode =
    brandChoice === NEW_OPTION ? slugifyCode(newBrandName) : (selectedBrand?.code ?? "")
  const selectedSize = activeSizes.find((s) => s._id === sizeChoice)
  const newSizeKgNumber = Number(newSizeKg)
  const sizeKg =
    sizeChoice === NEW_OPTION
      ? Number.isFinite(newSizeKgNumber) && newSizeKgNumber > 0
        ? newSizeKgNumber
        : null
      : selectedSize
        ? selectedSize.capacityGrams / 1000
        : null

  const pickBrand = (common: { nameEn: string; nameBn: string }) => {
    const existing = activeBrands.find(
      (b) =>
        b.code === slugifyCode(common.nameEn) ||
        b.nameEn.trim().toLowerCase() === common.nameEn.toLowerCase()
    )
    if (existing) {
      setBrandChoice(existing._id)
    } else {
      setBrandChoice(NEW_OPTION)
      setNewBrandName(common.nameEn)
      setNewBrandNameBn(common.nameBn)
    }
  }

  const pickSize = (kg: number) => {
    const existing = activeSizes.find((s) => s.capacityGrams === Math.round(kg * 1000))
    if (existing) {
      setSizeChoice(existing._id)
    } else {
      setSizeChoice(NEW_OPTION)
      setNewSizeKg(String(kg))
    }
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const purchasePrice = takaToPoisha(purchaseTaka)
    const sellingPrice = takaToPoisha(sellingTaka)
    const openingFullQty = openingFull.trim() === "" ? 0 : Number(openingFull)
    const openingEmptyQty = openingEmpty.trim() === "" ? 0 : Number(openingEmpty)
    const openingValid =
      Number.isInteger(openingFullQty) && openingFullQty >= 0 &&
      Number.isInteger(openingEmptyQty) && openingEmptyQty >= 0
    const brandValid =
      brandChoice === NEW_OPTION ? brandCode !== "" && newBrandName.trim() !== "" : Boolean(selectedBrand)
    const sizeValid =
      sizeChoice === NEW_OPTION
        ? sizeKg !== null && sizeKg >= 0.01 && sizeKg <= 1000 && Number.isSafeInteger(Math.round(sizeKg * 1000))
        : Boolean(selectedSize)
    if (!brandValid || !sizeValid || !openingValid || purchasePrice === null || sellingPrice === null) {
      setFormError(t.pages.products.formErrorFallback)
      return
    }
    setFormError(null)
    setBusy(true)
    try {
      const brand =
        brandChoice === NEW_OPTION
          ? await createBrand({
              code: brandCode,
              nameEn: newBrandName.trim(),
              nameBn: newBrandNameBn.trim() || undefined,
            })
          : selectedBrand!
      const size =
        sizeChoice === NEW_OPTION
          ? await createCylinderSize({
              code: slugifyCode(`${kgText(Math.round(sizeKg! * 1000))}kg`),
              capacityGrams: Math.round(sizeKg! * 1000),
              labelEn: `${kgText(Math.round(sizeKg! * 1000))} kg`,
            })
          : selectedSize!
      const created = await createProduct({
        kind: "lpg_cylinder",
        brandId: brand._id,
        cylinderSizeId: size._id,
        brand: brand.code,
        cylinderSizeKg: size.capacityGrams / 1000,
        purchasePrice: purchasePrice!,
        sellingPrice: sellingPrice!,
        status: "active",
      })
      // শুরুর স্টক: bottles already in the shop when the product is
      // first added, via the existing opening-stock endpoint. If this
      // second call fails the product still exists — say so plainly
      // instead of failing the whole form (a retry would duplicate).
      if (openingFullQty > 0 || openingEmptyQty > 0) {
        // Persisted key: on failure this form closes and the dealer
        // retries from the Stock page opening form, which recomputes
        // this same fingerprint (product + quantities, note excluded)
        // and reuses the key instead of double-adding opening stock.
        const attempt = persistedIdempotencyAttempt(
          JSON.stringify([created._id, openingFullQty, openingEmptyQty, 0, 0]),
          "opening"
        )
        try {
          await recordOpeningStock({
            productId: created._id,
            quantities: { full: openingFullQty, empty: openingEmptyQty, damaged: 0, rejected: 0 },
            idempotencyKey: attempt.key,
            note: "Opening stock from Products page",
          })
          clearPersistedIdempotencyAttempt("opening", attempt.fingerprint, attempt.key)
        } catch {
          toast.error(
            "পণ্য যোগ হয়েছে, কিন্তু শুরুর স্টক সেভ হয়নি — Stock পেজ থেকে শুরুর স্টক লিখুন। (Product added, opening stock not saved.)"
          )
          onDone()
          return
        }
      }
      toast.success(t.pages.products.createdToast)
      onDone()
    } catch (error) {
      // Inline only, localized — no toast on top of it (see
      // productFormErrorMessage: one failed save, one message).
      setFormError(productFormErrorMessage(error, t))
      // A brand/size created before the failure is real server state —
      // refresh the lists so a retry picks it instead of duplicating it.
      onListsChanged()
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <p className="mb-2 text-[13px] font-semibold text-foreground/85">
          ব্র্যান্ড বেছে নিন (Brand)
        </p>
        <div className="flex flex-wrap gap-2">
          {COMMON_BRANDS.map((common) => {
            const isPicked =
              selectedBrand?.code === slugifyCode(common.nameEn) ||
              (brandChoice === NEW_OPTION && newBrandName.trim().toLowerCase() === common.nameEn.toLowerCase())
            return (
              <button
                key={common.nameEn}
                type="button"
                aria-pressed={isPicked}
                onClick={() => pickBrand(common)}
                className={cn(
                  "min-h-11 rounded-full px-4 py-2 text-sm font-bold ring-1 ring-inset transition-all",
                  isPicked
                    ? "bg-[#175c3a] text-white ring-[#175c3a] dark:bg-green-700 dark:ring-green-700"
                    : "bg-card text-foreground ring-border hover:bg-accent"
                )}
              >
                {common.nameBn} · {common.nameEn}
              </button>
            )
          })}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          অন্য ব্র্যান্ড হলে নিচের তালিকা থেকে বাছুন বা নতুন ব্র্যান্ড লিখুন। (Custom brand allowed below.)
        </p>
      </div>
      <Field label={t.pages.products.brandLabel}>
        <select
          className={SELECT_CLASS}
          value={brandChoice}
          onChange={(event) => setBrandChoice(event.target.value)}
        >
          <option value="">{t.pages.products.brandLabel}</option>
          {activeBrands.map((brand) => (
            <option key={brand._id} value={brand._id}>
              {brandDisplayName(brand, lang)}
              {brand.scope === "shared" ? ` · ${t.pages.products.sharedBadge}` : ""}
            </option>
          ))}
          <option value={NEW_OPTION}>{t.pages.products.newBrandOption}</option>
        </select>
      </Field>

      {brandChoice === NEW_OPTION && (
        <div className="space-y-3 rounded-2xl border border-dashed border-border p-3.5">
          <Field label={t.pages.products.brandNameLabel}>
            <input
              className={INPUT_CLASS}
              value={newBrandName}
              onChange={(event) => setNewBrandName(event.target.value)}
              placeholder="Beximco LPG"
            />
          </Field>
          <Field label={t.pages.products.brandNameBnLabel}>
            <input
              className={INPUT_CLASS}
              value={newBrandNameBn}
              onChange={(event) => setNewBrandNameBn(event.target.value)}
            />
          </Field>
          {brandCode && (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {t.pages.products.brandCodeHint(brandCode)}
            </p>
          )}
        </div>
      )}

      <div>
        <p className="mb-2 text-[13px] font-semibold text-foreground/85">
          সাইজ বেছে নিন (Size)
        </p>
        <div className="flex flex-wrap gap-2">
          {COMMON_SIZES_KG.map((kg) => {
            const isPicked = sizeKg === kg
            return (
              <button
                key={kg}
                type="button"
                aria-pressed={isPicked}
                onClick={() => pickSize(kg)}
                className={cn(
                  "min-h-11 rounded-full px-4 py-2 text-sm font-bold tabular-nums ring-1 ring-inset transition-all",
                  isPicked
                    ? "bg-[#175c3a] text-white ring-[#175c3a] dark:bg-green-700 dark:ring-green-700"
                    : "bg-card text-foreground ring-border hover:bg-accent"
                )}
              >
                {kg} kg
              </button>
            )
          })}
        </div>
      </div>
      <Field label={t.pages.products.sizeLabel}>
        <select
          className={SELECT_CLASS}
          value={sizeChoice}
          onChange={(event) => setSizeChoice(event.target.value)}
        >
          <option value="">{t.pages.products.sizeLabel}</option>
          {activeSizes.map((size) => (
            <option key={size._id} value={size._id}>
              {sizeDisplayLabel(size, lang)}
              {size.scope === "shared" ? ` · ${t.pages.products.sharedBadge}` : ""}
            </option>
          ))}
          <option value={NEW_OPTION}>{t.pages.products.newSizeOption}</option>
        </select>
      </Field>

      {sizeChoice === NEW_OPTION && (
        <div className="rounded-2xl border border-dashed border-border p-3.5">
          <Field label={t.pages.products.sizeKgLabel} hint={t.pages.products.sizeKgHint}>
            <input
              className={INPUT_CLASS}
              inputMode="decimal"
              value={newSizeKg}
              onChange={(event) => setNewSizeKg(event.target.value)}
              placeholder="12"
            />
          </Field>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Field label={BUY_PRICE_LABEL}>
          <input
            className={INPUT_CLASS}
            inputMode="decimal"
            value={purchaseTaka}
            onChange={(event) => setPurchaseTaka(event.target.value)}
            placeholder="1250"
          />
        </Field>
        <Field label={SELL_PRICE_LABEL}>
          <input
            className={INPUT_CLASS}
            inputMode="decimal"
            value={sellingTaka}
            onChange={(event) => setSellingTaka(event.target.value)}
            placeholder="1450"
          />
        </Field>
      </div>

      <div className="rounded-2xl border border-dashed border-border p-3.5">
        <p className="text-[13px] font-semibold text-foreground/85">
          শুরুর স্টক (Opening stock, optional)
        </p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          দোকানে এখনই এই বোতল থাকলে লিখুন — না থাকলে খালি রাখুন, পরে কেনা/Refill থেকে স্টক আসবে।
        </p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Field label="ভরা বোতল (Full)">
            <input
              className={INPUT_CLASS}
              inputMode="numeric"
              value={openingFull}
              onChange={(event) => setOpeningFull(event.target.value)}
              placeholder="0"
            />
          </Field>
          <Field label="খালি বোতল (Empty)">
            <input
              className={INPUT_CLASS}
              inputMode="numeric"
              value={openingEmpty}
              onChange={(event) => setOpeningEmpty(event.target.value)}
              placeholder="0"
            />
          </Field>
        </div>
      </div>

      {formError && (
        <p className="text-sm font-semibold text-[#b3271e] dark:text-red-300">{formError}</p>
      )}
      <button type="submit" disabled={busy} className={cn(BTN_PRIMARY, "w-full")}>
        {busy ? t.common.saving : t.common.save}
      </button>
    </form>
  )
}

/**
 * Accessory card — regulator / pipe / stove. Amber band (the warm
 * secondary of the design system) so accessories read as a different
 * family from green cylinders at a glance. Stock count + one-tap
 * restock complete on this same card; no page change.
 */
function AccessoryCard({
  product,
  index,
  stockQty,
  onEdit,
  onDelete,
  onStockChanged,
}: {
  product: Product
  index: number
  stockQty: number
  onEdit: () => void
  onDelete: () => void
  onStockChanged: () => void
}) {
  const { lang, t } = useDashboardLanguage()
  const toast = useToast()
  const [restockOpen, setRestockOpen] = React.useState(false)
  const [restockQty, setRestockQty] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  // Stable restock key: retrying after an uncertain failure reuses it
  // (no double stock add); editing quantity mints a new one.
  const restockAttemptRef = React.useRef<IdempotencyAttempt | null>(null)
  const margin = product.sellingPrice - product.purchasePrice

  const submitRestock = async () => {
    const qty = Number(restockQty)
    if (!Number.isInteger(qty) || qty <= 0) return
    setBusy(true)
    restockAttemptRef.current = idempotencyKeyForAttempt(
      restockAttemptRef.current,
      JSON.stringify([product._id, "accessory", qty, "Stock added from Products page"]),
      "adjust"
    )
    try {
      await recordStockAdjustment({
        productId: product._id,
        bucket: "accessory",
        delta: qty,
        reason: "Stock added from Products page",
        idempotencyKey: restockAttemptRef.current.key,
      })
      restockAttemptRef.current = null
      toast.success(t.pages.products.accessoryStockSaved)
      setRestockQty("")
      setRestockOpen(false)
      onStockChanged()
    } catch (error) {
      toast.error(apiErrorMessage(error, t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <article
      className={cn(
        "ghd-rise ghd-product-card rounded-2xl border border-border/70 bg-card p-5",
        CARD_SHADOW
      )}
      style={{ animationDelay: `${Math.min(index, 6) * 70}ms` }}
    >
      <div className="flex items-center gap-2 rounded-xl bg-[#e9a13b]/15 px-3 py-2 text-[#8a5a10] ring-1 ring-inset ring-[#e9a13b]/40 dark:bg-amber-400/10 dark:text-amber-300 dark:ring-amber-400/30">
        <Wrench className="size-4 shrink-0" aria-hidden="true" />
        <h3 className="min-w-0 truncate text-[15px] font-black">{productLabel(product, lang)}</h3>
        <span className="ml-auto shrink-0 rounded-full bg-card/80 px-2.5 py-1 text-xs font-black tabular-nums dark:bg-white/10">
          {t.pages.products.accessoryStockNow(formatCount(stockQty, lang))}
        </span>
      </div>

      <div className="mt-4">
        <p className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
          {"বিক্রির দাম · Sell"}
        </p>
        <p className="mt-0.5 text-[26px] leading-8 font-black tabular-nums text-[#175c3a] dark:text-green-300">
          {formatTaka(product.sellingPrice, lang)}
        </p>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
            {"কেনা দাম · Buy"}
          </dt>
          <dd className="mt-0.5 font-black tabular-nums">{formatTaka(product.purchasePrice, lang)}</dd>
        </div>
        <div>
          <dt className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
            {"লাভ · Margin"}
          </dt>
          <dd
            className={cn(
              "mt-0.5 font-black tabular-nums",
              margin < 0 ? "text-[#b3271e] dark:text-red-300" : "text-[#175c3a] dark:text-green-300"
            )}
          >
            {formatTaka(margin, lang)}
          </dd>
        </div>
      </dl>

      {restockOpen && (
        <div className="mt-4 flex items-end gap-2 rounded-2xl border border-dashed border-[#e9a13b]/50 bg-[#e9a13b]/[0.06] p-3 dark:border-amber-400/30">
          <div className="min-w-0 flex-1">
            <Field label={t.pages.products.accessoryAddStockQty}>
              <input
                className={INPUT_CLASS}
                inputMode="numeric"
                autoFocus
                value={restockQty}
                onChange={(event) => setRestockQty(event.target.value)}
                placeholder="10"
              />
            </Field>
          </div>
          <button
            type="button"
            disabled={busy || !(Number(restockQty) > 0)}
            onClick={submitRestock}
            className={BTN_PRIMARY}
          >
            {busy ? t.common.saving : t.common.save}
          </button>
        </div>
      )}

      <div className="mt-5 flex gap-2 border-t border-dashed border-border pt-4">
        <button
          type="button"
          onClick={() => setRestockOpen((open) => !open)}
          className={cn(BTN_SECONDARY, "flex-1")}
        >
          <Plus className="size-4" aria-hidden="true" />
          {t.pages.products.accessoryAddStock}
        </button>
        <button type="button" onClick={onEdit} className={cn(BTN_SECONDARY, "flex-1")}>
          <Pencil className="size-4" aria-hidden="true" />
          {t.common.edit}
        </button>
        <button type="button" onClick={onDelete} className={cn(BTN_DANGER, "flex-1")}>
          <Trash2 className="size-4" aria-hidden="true" />
          {t.pages.products.deleteButton}
        </button>
      </div>
    </article>
  )
}

/**
 * Add / edit an accessory: name + buy/sell price (+ opening stock on
 * create). Deliberately the shortest form on the page — a dealer adds
 * a regulator in under a minute, no brand/size/SKU questions.
 */
function AccessoryForm({ product, onDone }: { product?: Product; onDone: () => void }) {
  const { t } = useDashboardLanguage()
  const toast = useToast()
  const [name, setName] = React.useState(product?.nameEn ?? "")
  const [nameBn, setNameBn] = React.useState(product?.nameBn ?? "")
  const [purchaseTaka, setPurchaseTaka] = React.useState(
    product ? poishaToTakaInput(product.purchasePrice) : ""
  )
  const [sellingTaka, setSellingTaka] = React.useState(
    product ? poishaToTakaInput(product.sellingPrice) : ""
  )
  const [openingQty, setOpeningQty] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [formError, setFormError] = React.useState<string | null>(null)
  // Stable opening-stock key: retrying after an uncertain failure
  // reuses it (no double opening stock); editing quantity mints a
  // new one. Cleared only on success.
  const openingAttemptRef = React.useRef<IdempotencyAttempt | null>(null)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const purchasePrice = takaToPoisha(purchaseTaka)
    const sellingPrice = takaToPoisha(sellingTaka)
    const qty = openingQty.trim() === "" ? 0 : Number(openingQty)
    if (
      name.trim() === "" ||
      purchasePrice === null ||
      sellingPrice === null ||
      !Number.isInteger(qty) ||
      qty < 0
    ) {
      setFormError(t.pages.products.formErrorFallback)
      return
    }
    setFormError(null)
    setBusy(true)
    try {
      if (product) {
        await updateProduct(product._id, {
          nameEn: name.trim(),
          nameBn: nameBn.trim() || undefined,
          purchasePrice,
          sellingPrice,
        })
        toast.success(t.pages.products.accessoryUpdatedToast)
      } else {
        const created = await createProduct({
          kind: "accessory",
          nameEn: name.trim(),
          nameBn: nameBn.trim() || undefined,
          purchasePrice,
          sellingPrice,
          status: "active",
        })
        if (qty > 0) {
          openingAttemptRef.current = idempotencyKeyForAttempt(
            openingAttemptRef.current,
            JSON.stringify([created._id, "accessory", qty, "Opening stock"]),
            "opening"
          )
          await recordStockAdjustment({
            productId: created._id,
            bucket: "accessory",
            delta: qty,
            reason: "Opening stock",
            idempotencyKey: openingAttemptRef.current.key,
          })
          openingAttemptRef.current = null
        }
        toast.success(t.pages.products.accessoryCreatedToast)
      }
      onDone()
    } catch (error) {
      setFormError(productFormErrorMessage(error, t))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label={t.pages.products.accessoryNameLabel}>
        <input
          className={INPUT_CLASS}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={t.pages.products.accessoryNamePlaceholder}
          autoFocus
        />
      </Field>
      <Field label={t.pages.products.accessoryNameBnLabel}>
        <input
          className={INPUT_CLASS}
          value={nameBn}
          onChange={(event) => setNameBn(event.target.value)}
          placeholder="রেগুলেটর"
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={BUY_PRICE_LABEL}>
          <input
            className={INPUT_CLASS}
            inputMode="decimal"
            value={purchaseTaka}
            onChange={(event) => setPurchaseTaka(event.target.value)}
            placeholder="350"
          />
        </Field>
        <Field label={SELL_PRICE_LABEL}>
          <input
            className={INPUT_CLASS}
            inputMode="decimal"
            value={sellingTaka}
            onChange={(event) => setSellingTaka(event.target.value)}
            placeholder="450"
          />
        </Field>
      </div>
      {!product && (
        <Field label="শুরুর স্টক — এখন কয়টা আছে (Opening stock)">
          <input
            className={INPUT_CLASS}
            inputMode="numeric"
            value={openingQty}
            onChange={(event) => setOpeningQty(event.target.value)}
            placeholder="0"
          />
        </Field>
      )}
      {formError && (
        <p className="text-sm font-semibold text-[#b3271e] dark:text-red-300">{formError}</p>
      )}
      <button type="submit" disabled={busy} className={cn(BTN_PRIMARY, "w-full")}>
        {busy ? t.common.saving : t.common.save}
      </button>
    </form>
  )
}
