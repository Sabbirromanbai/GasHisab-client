"use client"

import * as React from "react"

import { cn } from "@workspace/ui/lib/utils"
import {
  createSupplier,
  updateSupplier,
  type CatalogBrand,
  type Supplier,
} from "@/lib/api"
import { useToast } from "@/components/toast"
import { useDashboardLanguage } from "./language"
import { BTN_PRIMARY, Field, INPUT_CLASS } from "./ui-bits"

/**
 * Supplier create/edit — shared by the Purchases page (supplier
 * section AND the inline "+ Add supplier" inside the purchase form)
 * and the Refill page, so a dealer can add a plant/dealer from
 * wherever they first need one. The refill brands are a multi-select
 * of the catalog brands (shared + own) — each ticked brand is saved
 * as a `brandAuthorizations` entry carrying BOTH the legacy
 * brand-code string and the catalog brandId, the two keys the refill
 * service matches on. Authorizations that predate the catalog (no
 * matching brand entry) are preserved untouched so an edit never
 * silently drops a plant's refill permission. `onDone` receives the
 * saved supplier so a host form can auto-select it.
 */
export function SupplierForm({
  brands,
  supplier,
  onDone,
}: {
  brands: CatalogBrand[]
  supplier?: Supplier
  onDone: (saved?: Supplier) => void
}) {
  const { t } = useDashboardLanguage()
  const toast = useToast()
  const [name, setName] = React.useState(supplier?.name ?? "")
  const [phone, setPhone] = React.useState(supplier?.mobile || supplier?.contact?.phone || "")
  const [email, setEmail] = React.useState(supplier?.contact?.email ?? "")
  const [address, setAddress] = React.useState(supplier?.address ?? "")
  const [selectedBrandIds, setSelectedBrandIds] = React.useState<Set<string>>(() => {
    const ids = new Set<string>()
    for (const auth of supplier?.brandAuthorizations ?? []) {
      const match = brands.find(
        (b) => (auth.brandId && b._id === auth.brandId) || b.code === auth.brand
      )
      if (match) ids.add(match._id)
    }
    return ids
  })
  const [busy, setBusy] = React.useState(false)
  const [nameError, setNameError] = React.useState(false)

  const toggleBrand = (brandId: string) => {
    setSelectedBrandIds((current) => {
      const next = new Set(current)
      if (next.has(brandId)) next.delete(brandId)
      else next.add(brandId)
      return next
    })
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!name.trim()) {
      setNameError(true)
      return
    }
    setBusy(true)
    try {
      const chosen = brands.filter((b) => selectedBrandIds.has(b._id))
      // Keep authorizations with no catalog counterpart (legacy strings).
      const preserved = (supplier?.brandAuthorizations ?? [])
        .filter((auth) => !brands.some((b) => b._id === auth.brandId || b.code === auth.brand))
        .map((auth) => ({
          brand: auth.brand,
          ...(auth.brandId ? { brandId: auth.brandId } : {}),
          status: (auth.status === "inactive" ? "inactive" : "active") as "active" | "inactive",
        }))
      const brandAuthorizations = [
        ...preserved,
        ...chosen
          .filter((b) => !preserved.some((p) => p.brand === b.code))
          .map((b) => ({ brand: b.code, brandId: b._id, status: "active" as const })),
      ]
      const payload = {
        name: name.trim(),
        mobile: phone.trim() || undefined,
        email: email.trim() || undefined,
        address: address.trim() || undefined,
        brandAuthorizations,
      }
      let saved: Supplier
      if (supplier) {
        saved = await updateSupplier(supplier._id, payload)
        toast.success(t.pages.purchases.supplierUpdated)
      } else {
        saved = await createSupplier(payload)
        toast.success(t.pages.purchases.supplierAdded)
      }
      onDone(saved)
    } catch {
      toast.error(t.common.somethingWrong)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label={t.common.name}>
        <input className={INPUT_CLASS} value={name} onChange={(event) => setName(event.target.value)} aria-invalid={nameError} autoFocus />
        {nameError && (
          <span className="mt-1 block text-xs font-semibold text-[#b3271e] dark:text-red-300">{t.common.required}</span>
        )}
      </Field>
      <Field label={t.common.phone}>
        <input className={INPUT_CLASS} value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="tel" />
      </Field>
      <Field label={t.common.email}>
        <input className={INPUT_CLASS} value={email} onChange={(event) => setEmail(event.target.value)} inputMode="email" />
      </Field>
      <Field label={t.common.address}>
        <input className={INPUT_CLASS} value={address} onChange={(event) => setAddress(event.target.value)} />
      </Field>
      <Field label={t.pages.purchases.brandsLabel} hint={brands.length > 0 ? t.pages.purchases.brandsHint : undefined}>
        {brands.length === 0 ? (
          <p className="rounded-xl bg-muted/50 px-3.5 py-3 text-sm leading-relaxed text-muted-foreground dark:bg-white/[0.04]">
            {t.pages.purchases.brandsEmpty}
          </p>
        ) : (
          <span className="flex flex-wrap gap-2">
            {brands
              .filter((b) => b.status === "active")
              .map((brand) => {
                const selected = selectedBrandIds.has(brand._id)
                return (
                  <button
                    key={brand._id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleBrand(brand._id)}
                    className={cn(
                      "rounded-full px-3.5 py-2 text-sm font-bold ring-1 ring-inset transition-all duration-200 focus-visible:outline-2 focus-visible:outline-ring",
                      selected
                        ? "bg-[#175c3a] text-white ring-[#175c3a] dark:bg-green-700 dark:ring-green-700"
                        : "bg-card text-muted-foreground ring-border hover:bg-accent hover:text-foreground"
                    )}
                  >
                    {brand.nameEn}
                  </button>
                )
              })}
          </span>
        )}
      </Field>
      <button type="submit" disabled={busy} className={cn(BTN_PRIMARY, "w-full")}>
        {busy ? t.common.saving : t.common.save}
      </button>
    </form>
  )
}
