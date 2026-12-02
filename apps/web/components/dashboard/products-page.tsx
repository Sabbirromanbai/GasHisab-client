"use client"

import * as React from "react"
import { Package, Plus } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import {
  ApiError,
  createBrand,
  createCylinderSize,
  createProduct,
  fetchBrands,
  fetchCylinderSizes,
  fetchProducts,
  formatTaka,
  takaToPoisha,
  type CatalogBrand,
  type CylinderSize,
  type Product,
} from "@/lib/api"
import { useToast } from "@/components/toast"
import { useDashboardLanguage, type Lang } from "./language"
import {
  BTN_PRIMARY,
  CARD_SHADOW,
  EmptyState,
  ErrorState,
  Field,
  INPUT_CLASS,
  PageHeader,
  PartialNotice,
  SELECT_CLASS,
  Sheet,
  SkeletonRows,
  StatusBadge,
  useApiData,
} from "./ui-bits"

const NEW_OPTION = "__new__"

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
 * Products — the dealer's catalog setup. A product is a brand + a
 * cylinder size + the dealer's own prices; brands and sizes are picked
 * from the shared + own lists, or created inline (the backend forces
 * tenant-created entries to scope "business"). Sales, purchases, stock
 * and refill all read this list, so a fresh business starts here.
 */
export function ProductsPage() {
  const { t } = useDashboardLanguage()
  const [formOpen, setFormOpen] = React.useState(false)

  const { data, error, loading, reload } = useApiData(
    async (signal) => {
      const [productsResult, brandsResult, sizesResult] = await Promise.allSettled([
        fetchProducts(signal),
        fetchBrands(signal),
        fetchCylinderSizes(signal),
      ])
      // The product list is the page's reason to exist — its failure is
      // the full error state. Brands/sizes only feed the create form, so
      // their failure degrades to a partial notice instead.
      if (productsResult.status === "rejected") throw productsResult.reason
      return {
        products: productsResult.value,
        brands: brandsResult.status === "fulfilled" ? brandsResult.value : [],
        sizes: sizesResult.status === "fulfilled" ? sizesResult.value : [],
        partial: brandsResult.status === "rejected" || sizesResult.status === "rejected",
      }
    },
    []
  )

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

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.pages.products.heading}
        sub={t.pages.products.sub}
        action={
          data ? (
            <button type="button" onClick={() => setFormOpen(true)} className={BTN_PRIMARY}>
              <Plus className="size-4" aria-hidden="true" />
              {t.pages.products.addButton}
            </button>
          ) : undefined
        }
      />

      {loading && <SkeletonRows />}
      {error && <ErrorState onRetry={reload} />}
      {data && data.partial && <PartialNotice onRetry={reload} />}

      {data && data.products.length === 0 && (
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
      )}

      {data && data.products.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          {data.products.map((product, i) => (
            <ProductCard
              key={product._id}
              product={product}
              index={i}
              brand={product.brandId ? brandById.get(product.brandId) : undefined}
              size={product.cylinderSizeId ? sizeById.get(product.cylinderSizeId) : undefined}
            />
          ))}
        </div>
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
    </div>
  )
}

function ProductCard({
  product,
  index,
  brand,
  size,
}: {
  product: Product
  index: number
  brand?: CatalogBrand
  size?: CylinderSize
}) {
  const { lang, t } = useDashboardLanguage()
  const brandName = brand
    ? brandDisplayName(brand, lang)
    : product.brand.charAt(0).toUpperCase() + product.brand.slice(1)
  const sizeLabel = size ? sizeDisplayLabel(size, lang) : `${product.cylinderSizeKg} kg`
  const margin = product.sellingPrice - product.purchasePrice
  return (
    <article
      className={cn("ghd-rise rounded-2xl border border-border/70 bg-card p-5", CARD_SHADOW)}
      style={{ animationDelay: `${Math.min(index, 6) * 70}ms` }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-[15px] font-bold">
            {brandName} · {sizeLabel}
          </h3>
          {product.sku && (
            <p className="mt-0.5 truncate text-xs font-semibold tracking-wide text-muted-foreground">
              {product.sku}
            </p>
          )}
        </div>
        <StatusBadge status={product.status} />
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
        <div>
          <dt className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
            {t.pages.products.buyPriceShort}
          </dt>
          <dd className="mt-0.5 font-black tabular-nums">{formatTaka(product.purchasePrice, lang)}</dd>
        </div>
        <div>
          <dt className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
            {t.pages.products.sellPriceShort}
          </dt>
          <dd className="mt-0.5 font-black tabular-nums">{formatTaka(product.sellingPrice, lang)}</dd>
        </div>
        <div>
          <dt className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
            {t.pages.products.marginLabel}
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
    </article>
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
  const activeSizes = React.useMemo(
    () => sizes.filter((s) => s.status === "active").sort((a, b) => a.capacityGrams - b.capacityGrams),
    [sizes]
  )

  const [brandChoice, setBrandChoice] = React.useState("")
  const [newBrandName, setNewBrandName] = React.useState("")
  const [newBrandNameBn, setNewBrandNameBn] = React.useState("")
  const [sizeChoice, setSizeChoice] = React.useState("")
  const [newSizeKg, setNewSizeKg] = React.useState("")
  const [sku, setSku] = React.useState("")
  const [skuTouched, setSkuTouched] = React.useState(false)
  const [purchaseTaka, setPurchaseTaka] = React.useState("")
  const [sellingTaka, setSellingTaka] = React.useState("")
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

  // SKU follows the BRAND-SIZE pattern until the dealer edits it.
  React.useEffect(() => {
    if (skuTouched) return
    setSku(brandCode && sizeKg !== null ? `${brandCode.toUpperCase()}-${kgText(Math.round(sizeKg * 1000))}KG` : "")
  }, [brandCode, sizeKg, skuTouched])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const purchasePrice = takaToPoisha(purchaseTaka)
    const sellingPrice = takaToPoisha(sellingTaka)
    const brandValid =
      brandChoice === NEW_OPTION ? brandCode !== "" && newBrandName.trim() !== "" : Boolean(selectedBrand)
    const sizeValid =
      sizeChoice === NEW_OPTION
        ? sizeKg !== null && sizeKg >= 0.01 && sizeKg <= 1000 && Number.isSafeInteger(Math.round(sizeKg * 1000))
        : Boolean(selectedSize)
    if (!brandValid || !sizeValid || purchasePrice === null || sellingPrice === null) {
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
      await createProduct({
        kind: "lpg_cylinder",
        brandId: brand._id,
        cylinderSizeId: size._id,
        brand: brand.code,
        cylinderSizeKg: size.capacityGrams / 1000,
        purchasePrice: purchasePrice!,
        sellingPrice: sellingPrice!,
        sku: sku.trim() || undefined,
        status: "active",
      })
      toast.success(t.pages.products.createdToast)
      onDone()
    } catch (error) {
      const message = error instanceof ApiError ? error.message : t.pages.products.formErrorFallback
      setFormError(message)
      toast.error(message)
      // A brand/size created before the failure is real server state —
      // refresh the lists so a retry picks it instead of duplicating it.
      onListsChanged()
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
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

      <Field label={t.pages.products.skuLabel} hint={t.pages.products.skuHint}>
        <input
          className={INPUT_CLASS}
          value={sku}
          onChange={(event) => {
            setSku(event.target.value)
            setSkuTouched(true)
          }}
          placeholder="BEXIMCO-12KG"
        />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label={t.pages.products.purchasePriceLabel}>
          <input
            className={INPUT_CLASS}
            inputMode="decimal"
            value={purchaseTaka}
            onChange={(event) => setPurchaseTaka(event.target.value)}
            placeholder="1250"
          />
        </Field>
        <Field label={t.pages.products.sellingPriceLabel}>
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
