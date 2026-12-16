"use client"

/**
 * GasHisab AI assistant (MVP, local build 2026-12-15).
 * Dealer says/types in Bangla or Banglish; the assistant prepares the
 * hisab and shows it in simple Bangla. NOTHING is saved silently —
 * every money/stock change needs the dealer's "হ্যাঁ, save করো" tap,
 * so a misheard word can never become wrong hisab.
 * Parser is deterministic rules (lib/ai-assistant-parser) — no paid
 * AI API, no API key. Saves go through the existing tenant APIs.
 */

import * as React from "react"
import { Bot, Mic, Send, Volume2, VolumeX, X } from "lucide-react"
import {
  ApiError,
  askAiAssistant,
  createBrand,
  createCustomer,
  createProduct,
  createStaff,
  createSupplier,
  deactivateCustomer,
  fetchCustomerPayments,
  fetchExpenses as fetchExpenseList,
  fetchPurchases,
  fetchStaff,
  fetchSupplierBalance,
  fetchVanTrips,
  recordOpeningDuePayment,
  recordPurchasePayment,
  recordStockAdjustment,
  removeStaff,
  startVanTrip,
  updateBusinessProfile,
  updateCustomer,
  updateProduct,
  updateSupplier,
  voidExpense,
  createExpense,
  createPurchase,
  createSale,
  dispatchRefillBatch,
  fetchCustomerSales,
  fetchCustomers,
  fetchBrands,
  fetchBusinessProfile,
  fetchCurrentStockAll,
  fetchDashboard,
  fetchExpenses,
  fetchExpenseCategories,
  fetchProducts,
  fetchRefillBatches,
  fetchSuppliers,
  formatCount,
  formatTaka,
  newIdempotencyKey,
  recordRefillReceipt,
  recordSalePayment,
  type Customer,
  type Product,
  type Supplier,
} from "@/lib/api"
import { parseCommand, type ParsedCommand } from "@/lib/ai-assistant-parser"

interface Message {
  from: "dealer" | "assistant"
  text: string
}

interface PendingAction {
  summary: string
  run: () => Promise<string>
  confirmations?: number
}
interface SlotAsk {
  cmd: ParsedCommand
  field: string
  options?: string[]
}

const QUICK = [
  "আজকের হিসাব",
  "Stock কত আছে?",
  "বাকি list",
  "কম stock আছে?",
  "আজকে লাভ কত?",
  "এখন থেকে delivery charge 60 টাকা",
  "Rahim ke 2ta Bashundhara gas dilam 2900 taka, 1000 baki",
]

const HELP_TEXT =
  "আমি আপনার GasHisab AI সহকারী। বাংলায় বললেই আমি হিসাব তৈরি করে দেব, আপনি “হ্যাঁ, save করো” চাপলেই save হবে — ভুল হিসাব যাতে না হয়।\n\n" +
  "আমি যা যা পারি:\n" +
  "• বিক্রি: “Rahim ke 2ta Bashundhara gas dilam 2900 taka, 1000 baki”\n" +
  "• বাকি টাকা নেওয়া: “Rahim 1000 taka dilo”\n" +
  "• খরচ: “van vara 500 taka khoroch”\n" +
  "• কেনা: “20ta gas kinlam 20000 taka”\n" +
  "• খালি পাঠানো: “plant e 20ta khali pathailam”\n" +
  "• ভরা আসা: “plant theke 18ta full asche”\n" +
  "• নতুন customer: “notun customer Karim, phone 01712345678”\n" +
  "• হিসাব জানা: “আজকের হিসাব”, “stock কত আছে?”, “বাকি list”, “আজকে লাভ কত?”\n" +
  "• Settings বদলানো: “এখন থেকে delivery charge 60 টাকা”, “low stock সীমা 5টা করো”, “offer লিখে দাও: 2টা নিলে delivery free”\n\n" +
  "নিচের button চাপুন, mic-এ voice-এ বলুন, অথবা লিখুন।"

const taka = (t: number) => formatTaka(Math.round(t * 100), "bn")
const poisha = (t: number) => Math.round(t * 100)

function pickProduct(products: Product[], sizeKg?: number, brand?: string): Product | undefined {
  let cylinders = products.filter((p) => p.kind !== "accessory" && p.status === "active")
  if (brand) {
    const branded = cylinders.filter((p) =>
      `${p.brand ?? ""} ${p.nameEn ?? ""} ${p.nameBn ?? ""}`.toLowerCase().includes(brand)
    )
    if (branded.length) cylinders = branded
  }
  if (sizeKg) {
    const sized = cylinders.find((p) => p.cylinderSizeKg === sizeKg)
    if (sized) return sized
  }
  return cylinders.find((p) => p.cylinderSizeKg === 12) ?? cylinders[0]
}

function productLabel(p: Product): string {
  return `${p.brand ?? p.nameBn ?? p.nameEn ?? "গ্যাস"} ${p.cylinderSizeKg ?? ""} কেজি`
}

async function findCustomer(name?: string): Promise<Customer[]> {
  if (!name) return []
  const { customers } = await fetchCustomers({ search: name, limit: 10 })
  const lower = name.toLowerCase()
  return customers.filter((c) => c.name.toLowerCase().includes(lower) || lower.includes(c.name.toLowerCase()))
}

async function findSupplier(name?: string): Promise<Supplier[]> {
  const { suppliers } = await fetchSuppliers({ search: name, limit: 10 })
  if (!name) return suppliers
  const lower = name.toLowerCase()
  return suppliers.filter((s) => s.name.toLowerCase().includes(lower) || lower.includes(s.name.toLowerCase()))
}

export function AiAssistant() {
  const [open, setOpen] = React.useState(false)
  const [input, setInput] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [listening, setListening] = React.useState(false)
  const [voiceReply, setVoiceReply] = React.useState(false)
  const voiceRef = React.useRef(false)
  const [pending, setPending] = React.useState<PendingAction | null>(null)
  const [slot, setSlot] = React.useState<SlotAsk | null>(null)
  const [messages, setMessages] = React.useState<Message[]>([
    {
      from: "assistant",
      text: "আসসালামু আলাইকুম! আমাকে বাংলায় বলুন — যেমন “Rahim ke 2ta gas dilam 2900 taka, 1000 baki”। আমি হিসাব তৈরি করে দেখাবো, আপনি “হ্যাঁ” চাপলেই save হবে।",
    },
  ])
  const scrollRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
  }, [messages, pending, open])

  const say = (text: string) => {
    setMessages((m) => [...m, { from: "assistant", text }])
    if (voiceRef.current && "speechSynthesis" in window) {
      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(text.replace(/[•✅]/g, ""))
      utterance.lang = "bn-BD"
      window.speechSynthesis.speak(utterance)
    }
  }

  function ask(cmd: ParsedCommand, field: string, question: string, options?: string[]) {
    setSlot({ cmd, field, options })
    say(question)
  }
  async function ensureProduct(cmd: ParsedCommand) {
    const products = await fetchProducts()
    let product = cmd.brand ? products.find((x) => x.status === "active" && `${x.brand ?? ""} ${x.nameEn ?? ""}`.toLowerCase().includes(cmd.brand!) && (!cmd.sizeKg || x.cylinderSizeKg === cmd.sizeKg)) : pickProduct(products, cmd.sizeKg, cmd.brand)
    if (!product && cmd.brand) {
      const similar = products.find((x) => x.status === "active" && x.cylinderSizeKg === (cmd.sizeKg ?? 12))
      const price = cmd.priceTaka ? poisha(cmd.priceTaka) : (similar?.sellingPrice ?? 145000)
      product = await createProduct({ brand: cmd.brand, cylinderSizeKg: cmd.sizeKg ?? 12, purchasePrice: Math.round(price * 0.9), sellingPrice: price, nameEn: `${cmd.brand} ${cmd.sizeKg ?? 12}kg` })
    }
    return product
  }
  async function prepare(cmd: ParsedCommand): Promise<void> {
    switch (cmd.intent) {
      case "greeting": {
        say("ওয়ালাইকুম আসসালাম! 😊 আমি আপনার GasHisab AI সহকারী। বাংলায় বললেই হবে — বিক্রি, বাকি, খরচ, stock, আজকের হিসাব, যেকোনো কথা। যেমন: “আজকের হিসাব” বা “Rahim ke 2ta gas dilam 2900 taka, 1000 baki”।")
        return
      }
      case "query_brands": {
        const [brands, products] = await Promise.all([fetchBrands().catch(() => []), fetchProducts().catch(() => [])])
        const byLower = new Map<string, string>()
        for (const n of [...brands.map((b) => b.nameEn), ...products.map((x) => x.brand).filter(Boolean) as string[]]) {
          const k = n.trim().toLowerCase()
          const prev = byLower.get(k)
          if (!prev || (prev === prev.toLowerCase() && n !== n.toLowerCase())) byLower.set(k, n.trim())
        }
        const names = [...byLower.values()]
        const mine = [...new Set(products.map((x) => x.brand?.trim().toLowerCase()).filter(Boolean) as string[])]
        say(names.length
          ? `এখন এই brand গুলো আছে:\n${names.map((n) => `• ${n}${mine.includes(n.toLowerCase()) ? " (আপনার stock-এ আছে)" : ""}`).join("\n")}\nকোন brand-এর stock/দাম জানতে চান, নাম বললেই হবে।`
          : "এখনো কোনো brand/product যোগ করা নাই। Stock page থেকে product যোগ করলে আমি brand অনুযায়ী হিসাব বলতে পারবো।")
        return
      }
      case "help": {
        say(HELP_TEXT)
        return
      }
      case "query_due_list": {
        const { customers } = await fetchCustomers({ limit: 100 })
        const due = customers
          .filter((c) => (c.outstandingDuePoisha ?? 0) > 0)
          .sort((a, b) => (b.outstandingDuePoisha ?? 0) - (a.outstandingDuePoisha ?? 0))
        if (!due.length) {
          say("কারো বাকি নাই। 🎉")
          return
        }
        say(
          `বাকি list (${formatCount(due.length, "bn")} জন):\n` +
            due.slice(0, 10).map((c) => `• ${c.name}: ${formatTaka(c.outstandingDuePoisha ?? 0, "bn")}`).join("\n") +
            (due.length > 10 ? `\n…আরো ${formatCount(due.length - 10, "bn")} জন` : "")
        )
        return
      }
      case "query_low_stock": {
        const [d, profile] = await Promise.all([fetchDashboard(), fetchBusinessProfile().catch(() => null)])
        const threshold = profile?.settings?.lowStockThreshold ?? 10
        const full = d.stock.fullQty + d.stock.newQty
        say(
          full <= threshold
            ? `⚠️ Stock কম! ভরা গ্যাস মাত্র ${formatCount(full, "bn")}টা। Plant-এ খালি পাঠান / refill আনুন।\n• খালি বোতল: ${formatCount(d.stock.emptyQty, "bn")}টা`
            : `Stock ঠিক আছে। ভরা গ্যাস: ${formatCount(full, "bn")}টা, খালি: ${formatCount(d.stock.emptyQty, "bn")}টা।`
        )
        return
      }
      case "query_profit": {
        const now = new Date()
        const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
        const [d, exp] = await Promise.all([
          fetchDashboard(),
          fetchExpenses({ month }).catch(() => null),
        ])
        say(
          `আজকের বিক্রি: ${formatTaka(d.today.sales.totalPoisha, "bn")}\n` +
            `নগদ পাইছেন: ${formatTaka(d.today.sales.paidPoisha, "bn")}\n` +
            (exp ? `এই মাসের মোট খরচ: ${formatTaka(exp.totalAmountPoisha, "bn")}\n` : "") +
            `সঠিক লাভের হিসাব Report page-এ পাবেন (কেনা দাম বাদ দিয়ে)।`
        )
        return
      }
      case "query_today": {
        const now = new Date()
        const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
        const [d, exp] = await Promise.all([
          fetchDashboard(),
          fetchExpenses({ month }).catch(() => null),
        ])
        say(
          `আজকের পুরা হিসাব:\n` +
            `• বিক্রি: ${formatCount(d.today.sales.count, "bn")}টা sale, ${formatCount(d.today.sales.quantity, "bn")}টা গ্যাস, মোট ${formatTaka(d.today.sales.totalPoisha, "bn")}\n` +
            `• নগদ পাইছেন: ${formatTaka(d.today.sales.paidPoisha, "bn")}\n` +
            `• আজকের নতুন বাকি: ${formatTaka(d.today.sales.duePoisha, "bn")}\n` +
            `• Refill: ভরা আসছে ${formatCount(d.today.refill.fullQty, "bn")}টা, খালি পাঠাইছেন ${formatCount(d.today.refill.dispatchedQty, "bn")}টা\n` +
            (exp ? `• এই মাসের মোট খরচ: ${formatTaka(exp.totalAmountPoisha, "bn")}\n` : "") +
            `• Stock: ভরা ${formatCount(d.stock.fullQty + d.stock.newQty, "bn")}টা, খালি ${formatCount(d.stock.emptyQty, "bn")}টা\n` +
            `• মোট বাকি পাবেন: ${formatTaka(d.customerDue.outstandingDuePoisha, "bn")} (${formatCount(d.customerDue.customersWithDue, "bn")} জন)\n` +
            `• Supplier/plant-কে দিতে হবে: ${formatTaka(d.supplierDue.purchaseDuePoisha, "bn")}`
        )
        return
      }
      case "query_stock": {
        if (cmd.brand) {
          const [products, stock] = await Promise.all([fetchProducts(), fetchCurrentStockAll().catch(() => null)])
          const mine = products.filter((x) => `${x.brand ?? ""} ${x.nameEn ?? ""}`.toLowerCase().includes(cmd.brand!))
          if (!mine.length) {
            say(`আপনার stock-এ ${cmd.brand} brand-এর কোনো product নাই। "ki ki brand ace?" বললে আপনার brand list দেখাবো।`)
            return
          }
          const rowBy = new Map((stock?.rows ?? []).map((r) => [r.productId, r]))
          say(`${cmd.brand} stock:\n` + mine.map((x) => {
            const r = rowBy.get(x._id)
            return `• ${productLabel(x)}: ভরা ${formatCount((r?.fullQty ?? 0) + (r?.newQty ?? 0), "bn")}টা, খালি ${formatCount(r?.emptyQty ?? 0, "bn")}টা, দাম ${formatTaka(x.sellingPrice, "bn")}`
          }).join("\n"))
          return
        }
        const d = await fetchDashboard()
        say(
          `পুরা Stock:\n• ভরা গ্যাস (refill): ${formatCount(d.stock.fullQty, "bn")}টা\n• নতুন ভরা গ্যাস: ${formatCount(d.stock.newQty, "bn")}টা\n• মোট বিক্রি করার মতো: ${formatCount(d.stock.fullQty + d.stock.newQty, "bn")}টা\n• খালি বোতল: ${formatCount(d.stock.emptyQty, "bn")}টা\n• নষ্ট: ${formatCount(d.stock.damagedQty, "bn")}টা, বাদ: ${formatCount(d.stock.rejectedQty, "bn")}টা` +
            (d.stock.fullQty + d.stock.newQty <= 10 ? "\n⚠️ Stock কম, refill আনার ব্যবস্থা করুন।" : "")
        )
        return
      }
      case "query_price": {
        const products = await fetchProducts()
        let mine = products
        if (cmd.brand) mine = mine.filter((x) => `${x.brand ?? ""} ${x.nameEn ?? ""}`.toLowerCase().includes(cmd.brand!))
        if (cmd.sizeKg) mine = mine.filter((x) => x.cylinderSizeKg === cmd.sizeKg)
        if (!mine.length) {
          say(cmd.brand ? `আপনার product-এ ${cmd.brand} নাই। আগে Products page-এ যোগ করুন।` : "কোনো product যোগ করা নাই। আগে Products page-এ গ্যাস যোগ করুন।")
          return
        }
        const kind = cmd.priceKind ?? "both"
        const head = kind === "buy" ? "কেনা দাম:" : kind === "sale" ? "বিক্রি দাম:" : "দাম:"
        say(head + "\n" + mine.slice(0, 20).map((x) => {
          const parts = [productLabel(x)]
          if (kind !== "buy") parts.push(`বিক্রি ${formatTaka(x.sellingPrice, "bn")}`)
          if (kind !== "sale") parts.push(`কেনা ${formatTaka(x.purchasePrice, "bn")}`)
          return "• " + parts.join(" — ")
        }).join("\n"))
        return
      }
      case "query_due": {
        if (cmd.customerName) {
          const matches = await findCustomer(cmd.customerName)
          if (matches.length === 1) {
            const c = matches[0]!
            say(`${c.name}-এর বাকি: ${formatTaka(c.outstandingDuePoisha ?? 0, "bn")}`)
            return
          }
        }
        const d = await fetchDashboard()
        say(
          `মোট বাকি: ${formatTaka(d.customerDue.outstandingDuePoisha, "bn")} (${formatCount(d.customerDue.customersWithDue, "bn")} জন customer)`
        )
        return
      }
      case "sale": {
        const qty = cmd.quantity ?? 1
        const products = await fetchProducts()
        const product = pickProduct(products, cmd.sizeKg, cmd.brand)
        if (!product) {
          say("কোনো গ্যাস product পেলাম না। আগে Products page-এ গ্যাস যোগ করুন।")
          return
        }
        const totalTaka = cmd.amountTaka ?? (product.sellingPrice / 100) * qty
        const unitPoisha = Math.round(poisha(totalTaka) / qty)
        const due = cmd.dueTaka ?? 0
        const paid = cmd.paidTaka ?? Math.max(0, totalTaka - due)
        if (paid + due > totalTaka) {
          say(`হিসাব মিলছে না: মোট ${taka(totalTaka)}, কিন্তু নগদ+বাকি তার বেশি। আবার বলুন।`)
          return
        }
        const matches = await findCustomer(cmd.customerName)
        if (matches.length > 1) {
          say(`“${cmd.customerName}” নামে ${matches.length} জন আছে: ${matches.map((c) => c.name).join(", ")}। পুরা নাম বলুন।`)
          return
        }
        const customer = matches[0]
        setPending({
          summary:
            `বিক্রি save করবো?\n• Customer: ${customer?.name ?? `${cmd.customerName ?? "নগদ customer"} (নতুন তৈরি হবে)`}\n` +
            `• ${productLabel(product)} × ${formatCount(qty, "bn")}টা\n• মোট: ${taka(totalTaka)}\n• নগদ: ${taka(paid)}\n• বাকি: ${taka(totalTaka - paid)}`,
          run: async () => {
            const buyer =
              customer ??
              (cmd.customerName ? await createCustomer({ name: cmd.customerName }) : undefined)
            const sale = await createSale({
              customerId: buyer?._id,
              items: [
                {
                  productId: product._id,
                  quantity: qty,
                  unitSellingPricePoisha: unitPoisha,
                  source: "refill",
                  returnedEmptyQty: qty,
                },
              ],
              note: `AI assistant: ${cmd.raw}`,
              idempotencyKey: newIdempotencyKey("ai-sale"),
            })
            if (paid > 0) {
              await recordSalePayment(sale._id, {
                amountPoisha: poisha(paid),
                method: "cash",
                idempotencyKey: newIdempotencyKey("ai-salepay"),
              })
            }
            return `✅ Save হয়েছে। Invoice: ${sale.invoiceNumber}, বাকি: ${taka(totalTaka - paid)}`
          },
        })
        return
      }
      case "payment": {
        if (!cmd.customerName || !cmd.amountTaka) {
          say("কার টাকা, কত টাকা — দুইটাই বলুন। যেমন “Rahim 1000 taka dilo”।")
          return
        }
        const matches = await findCustomer(cmd.customerName)
        if (matches.length !== 1) {
          say(matches.length === 0 ? `“${cmd.customerName}” নামে customer পেলাম না।` : `একই নামে ${matches.length} জন আছে, পুরা নাম বলুন।`)
          return
        }
        const customer = matches[0]!
        const { sales } = await fetchCustomerSales(customer._id)
        const dueSales = sales.filter((s) => s.dueAmount > 0)
        const totalDue = dueSales.reduce((sum, s) => sum + s.dueAmount, 0)
        if (totalDue <= 0) {
          say(`${customer.name}-এর কোনো বাকি নাই। (আগের বাকি থাকলে Customer page থেকে নিন।)`)
          return
        }
        if (poisha(cmd.amountTaka) > totalDue) {
          say(`${customer.name}-এর বাকি ${formatTaka(totalDue, "bn")}, কিন্তু আপনি বললেন ${taka(cmd.amountTaka)}। আবার বলুন।`)
          return
        }
        const amount = cmd.amountTaka
        setPending({
          summary: `বাকির টাকা save করবো?\n• Customer: ${customer.name}\n• পাইছেন: ${taka(amount)}\n• বাকি থাকবে: ${formatTaka(totalDue - poisha(amount), "bn")}`,
          run: async () => {
            let left = poisha(amount)
            for (const sale of dueSales) {
              if (left <= 0) break
              const pay = Math.min(left, sale.dueAmount)
              await recordSalePayment(sale._id, {
                amountPoisha: pay,
                method: "cash",
                idempotencyKey: newIdempotencyKey("ai-pay"),
                note: `AI assistant: ${cmd.raw}`,
              })
              left -= pay
            }
            return `✅ ${customer.name}-এর ${taka(amount)} save হয়েছে।`
          },
        })
        return
      }
      case "expense": {
        if (!cmd.amountTaka) {
          say("কত টাকা খরচ, বলুন। যেমন “van vara 500 taka khoroch”।")
          return
        }
        const categories = await fetchExpenseCategories()
        const text = cmd.raw.toLowerCase()
        const category =
          categories.find((c) => text.includes(c.name.toLowerCase())) ??
          categories.find((c) => c.isDefault) ??
          categories[0]
        if (!category) {
          say("খরচের category পেলাম না। আগে Expenses page-এ category বানান।")
          return
        }
        const amount = cmd.amountTaka
        setPending({
          summary: `খরচ save করবো?\n• ${cmd.raw}\n• Category: ${category.name}\n• টাকা: ${taka(amount)}`,
          run: async () => {
            await createExpense({
              categoryId: category._id,
              amountPoisha: poisha(amount),
              method: "cash",
              note: `AI assistant: ${cmd.raw}`,
              idempotencyKey: newIdempotencyKey("ai-exp"),
            })
            return `✅ খরচ ${taka(amount)} save হয়েছে।`
          },
        })
        return
      }
      case "add_customer": {
        if (!cmd.customerName) {
          say("Customer-এর নাম বলুন। যেমন “notun customer Karim, phone 01712345678”।")
          return
        }
        const name = cmd.customerName
        setPending({
          summary: `নতুন customer save করবো?\n• নাম: ${name}${cmd.phone ? `\n• Mobile: ${cmd.phone}` : ""}`,
          run: async () => {
            await createCustomer({ name, mobile: cmd.phone })
            return `✅ Customer “${name}” save হয়েছে।`
          },
        })
        return
      }
      case "purchase": {
        const qty = cmd.quantity ?? 1
        if (!cmd.amountTaka) {
          say("কত টাকায় কিনলেন, বলুন। যেমন “20ta gas kinlam 20000 taka”।")
          return
        }
        const [products, suppliers] = await Promise.all([fetchProducts(), findSupplier(cmd.supplierName)])
        const product = pickProduct(products, cmd.sizeKg, cmd.brand)
        if (!product) {
          say("কোনো গ্যাস product পেলাম না।")
          return
        }
        if (suppliers.length !== 1) {
          say(
            suppliers.length === 0
              ? "Supplier পেলাম না। কোন supplier থেকে কিনলেন, নাম বলুন।"
              : `Supplier অনেকগুলো: ${suppliers.map((s) => s.name).join(", ")}। নাম ধরে বলুন।`
          )
          return
        }
        const supplier = suppliers[0]!
        const total = cmd.amountTaka
        setPending({
          summary:
            `কেনা save করবো?\n• Supplier: ${supplier.name}\n• ${productLabel(product)} × ${formatCount(qty, "bn")}টা\n• মোট কেনা দাম: ${taka(total)}\n• টাকা এখনো দেওয়া হয় নাই (বাকি থাকবে)`,
          run: async () => {
            await createPurchase({
              supplierId: supplier._id,
              items: [
                {
                  productId: product._id,
                  quantity: qty,
                  unitCostPoisha: Math.round(poisha(total) / qty),
                  sellingPricePoisha: product.sellingPrice,
                },
              ],
              note: `AI assistant: ${cmd.raw}`,
              idempotencyKey: newIdempotencyKey("ai-purchase"),
            })
            return `✅ কেনা save হয়েছে। Supplier-এর বাকি: ${taka(total)}`
          },
        })
        return
      }
      case "refill_dispatch": {
        const qty = cmd.quantity ?? 0
        if (!qty) {
          say("কয়টা খালি পাঠালেন, বলুন। যেমন “plant e 20ta khali pathailam”।")
          return
        }
        const [products, suppliers] = await Promise.all([fetchProducts(), findSupplier(cmd.supplierName)])
        const product = pickProduct(products, cmd.sizeKg, cmd.brand)
        if (!product || suppliers.length !== 1) {
          say(!product ? "কোনো গ্যাস product পেলাম না।" : "কোন plant/supplier-এ পাঠালেন, নাম বলুন।")
          return
        }
        const supplier = suppliers[0]!
        setPending({
          summary: `খালি পাঠানো save করবো?\n• Plant: ${supplier.name}\n• ${productLabel(product)} খালি × ${formatCount(qty, "bn")}টা`,
          run: async () => {
            const batch = await dispatchRefillBatch({
              supplierId: supplier._id,
              dispatchNumber: `AI-${Date.now()}`,
              items: [{ productId: product._id, quantity: qty }],
            })
            return `✅ খালি পাঠানো save হয়েছে। Batch: ${batch.dispatchNumber}`
          },
        })
        return
      }
      case "refill_receive": {
        const qty = cmd.quantity ?? 0
        if (!qty) {
          say("কয়টা ভরা আসছে, বলুন। যেমন “plant theke 18ta full asche”।")
          return
        }
        const { batches } = await fetchRefillBatches({ limit: 20 })
        const open = batches.filter((b) => b.totals.remainingQty > 0)
        if (open.length !== 1) {
          say(
            open.length === 0
              ? "খালি পাঠানো কোনো batch বাকি নাই। আগে খালি পাঠানোর হিসাব তুলুন।"
              : `${open.length}টা batch বাকি আছে — কোনটা আসছে বুঝতে পারছি না। Refill page থেকে save করুন।`
          )
          return
        }
        const batch = open[0]!
        const item = batch.items.find((i) => i.dispatchedQty - i.receivedQty >= qty) ?? batch.items[0]
        if (!item) {
          say("Batch-এ কোনো item পেলাম না। Refill page থেকে save করুন।")
          return
        }
        setPending({
          summary: `ভরা গ্যাস আসা save করবো?\n• Plant: ${batch.supplierName ?? ""}\n• ভরা: ${formatCount(qty, "bn")}টা\n• বাকি থাকবে: ${formatCount(batch.totals.remainingQty - qty, "bn")}টা`,
          run: async () => {
            await recordRefillReceipt(batch._id, {
              idempotencyKey: newIdempotencyKey("ai-refill"),
              items: [{ batchItemId: item._id, fullQty: qty, rejectedQty: 0, damagedQty: 0 }],
              note: `AI assistant: ${cmd.raw}`,
            })
            return `✅ ভরা ${formatCount(qty, "bn")}টা save হয়েছে।`
          },
        })
        return
      }

      case "stock_add":
      case "stock_remove": {
        if (!cmd.brand) { ask(cmd, "brand", "কোন brand-এর stock? যেমন: Delta, Bashundhara, Jamuna — নামটা বলুন।"); return }
        if (!cmd.quantity) { ask(cmd, "quantity", `${cmd.brand} কয়টা ${cmd.intent === "stock_add" ? "যোগ" : "বাদ"} করবো? সংখ্যাটা বলুন।`); return }
        if (cmd.intent === "stock_add" && !cmd.bucket) { ask(cmd, "bucket", `${cmd.brand} ${cmd.quantity}টা — নতুন bottle, নাকি refill bottle?`, ["নতুন bottle", "Refill bottle"]); return }
        const products = await fetchProducts()
        const existing = products.find((x) => x.status === "active" && `${x.brand ?? ""} ${x.nameEn ?? ""}`.toLowerCase().includes(cmd.brand!))
        const stock = await fetchCurrentStockAll().catch(() => null)
        const cur = existing ? (stock?.rows.find((r) => r.productId === existing._id) ?? null) : null
        const curFull = (cur?.fullQty ?? 0) + (cur?.newQty ?? 0)
        const delta = cmd.intent === "stock_add" ? cmd.quantity : -cmd.quantity
        setPending({
          summary: `Stock ${delta > 0 ? "যোগ" : "বাদ"} করবো?\n• Brand: ${cmd.brand}${existing ? "" : " (নতুন product তৈরি হবে, 12kg)"}\n• ধরন: ${cmd.bucket === "new" ? "নতুন bottle" : "Refill bottle"}\n• পরিমাণ: ${delta > 0 ? "+" : ""}${delta}টা\n• এখন ভরা: ${curFull}টা → হবে: ${curFull + delta}টা`,
          run: async () => {
            const product = await ensureProduct(cmd)
            if (!product) return "Product পেলাম না।"
            await recordStockAdjustment({ productId: product._id, bucket: "full", delta, reason: `AI assistant: ${cmd.raw}`, idempotencyKey: newIdempotencyKey("ai-stock") })
            return `✅ ${cmd.brand} stock ${delta > 0 ? "যোগ" : "বাদ"} হয়েছে। এখন ভরা: ${curFull + delta}টা।`
          },
        })
        return
      }
      case "add_product": {
        if (!cmd.brand) { ask(cmd, "brand", "কোন brand-এর product যোগ করবো? নাম বলুন।"); return }
        setPending({ summary: `নতুন product যোগ করবো?\n• ${cmd.brand} ${cmd.sizeKg ?? 12}kg\n• দাম: ${cmd.priceTaka ? taka(cmd.priceTaka) : "অন্য product-এর মতো"}`, run: async () => { const pr = await ensureProduct(cmd); return pr ? `✅ ${productLabel(pr)} যোগ হয়েছে।` : "হয় নাই।" } })
        return
      }
      case "delete_product": {
        if (!cmd.brand) { ask(cmd, "brand", "কোন brand-এর product delete করবো? নাম বলুন।"); return }
        const products = await fetchProducts()
        const product = products.find((x) => x.status === "active" && `${x.brand ?? ""} ${x.nameEn ?? ""}`.toLowerCase().includes(cmd.brand!))
        if (!product) { say(`আপনার stock-এ ${cmd.brand} product নাই।`); return }
        setPending({ confirmations: 2, summary: `⚠️ DELETE: ${productLabel(product)} বন্ধ করে দেবো? পুরনো হিসাব থাকবে, নতুন বিক্রিতে আসবে না।`, run: async () => { await updateProduct(product._id, { status: "inactive" }); return `✅ ${productLabel(product)} delete (বন্ধ) হয়েছে।` } })
        return
      }
      case "price_change": {
        if (!cmd.brand) { ask(cmd, "brand", "কোন brand-এর দাম বদলাবো?"); return }
        if (!cmd.priceTaka) { ask(cmd, "priceTaka", `${cmd.brand}-এর নতুন দাম কত টাকা?`); return }
        const products = await fetchProducts()
        const product = products.find((x) => x.status === "active" && `${x.brand ?? ""} ${x.nameEn ?? ""}`.toLowerCase().includes(cmd.brand!))
        if (!product) { say(`${cmd.brand} product নাই। আগে যোগ করুন: "${cmd.brand} add koro"`); return }
        setPending({ summary: `দাম বদলাবো?\n• ${productLabel(product)}\n• এখন: ${formatTaka(product.sellingPrice, "bn")} → নতুন: ${taka(cmd.priceTaka)}`, run: async () => { await updateProduct(product._id, { sellingPrice: poisha(cmd.priceTaka!) }); return `✅ ${productLabel(product)} দাম এখন ${taka(cmd.priceTaka!)}।` } })
        return
      }
      case "delete_customer":
      case "edit_customer": {
        if (!cmd.customerName) { ask(cmd, "customerName", "কোন customer? নামটা বলুন।"); return }
        const matches = await findCustomer(cmd.customerName)
        if (matches.length !== 1) { say(matches.length ? `একই নামে ${matches.length} জন: ${matches.map((c) => c.name).join(", ")}। পুরা নাম বলুন।` : `"${cmd.customerName}" নামে customer পেলাম না।`); return }
        const c = matches[0]!
        if (cmd.intent === "delete_customer") setPending({ confirmations: 2, summary: `⚠️ DELETE: customer "${c.name}" বন্ধ করে দেবো? বাকি: ${formatTaka(c.outstandingDuePoisha ?? 0, "bn")}`, run: async () => { await deactivateCustomer(c._id); return `✅ ${c.name} delete (বন্ধ) হয়েছে।` } })
        else setPending({ summary: `Customer বদলাবো?\n• ${c.name}${cmd.phone ? `\n• নতুন phone: ${cmd.phone}` : ""}${cmd.newName ? `\n• নতুন নাম: ${cmd.newName}` : ""}`, run: async () => { await updateCustomer(c._id, { name: cmd.newName ?? c.name, mobile: cmd.phone ?? c.mobile, address: cmd.address ?? c.address }); return `✅ ${c.name} update হয়েছে।` } })
        return
      }
      case "add_supplier": {
        if (!cmd.supplierName) { ask(cmd, "supplierName", "Supplier/plant-এর নাম কী?"); return }
        setPending({ summary: `নতুন supplier যোগ করবো?\n• ${cmd.supplierName}${cmd.phone ? `\n• Phone: ${cmd.phone}` : ""}`, run: async () => { await createSupplier({ name: cmd.supplierName!, mobile: cmd.phone }); return `✅ Supplier ${cmd.supplierName} যোগ হয়েছে।` } })
        return
      }
      case "delete_supplier":
      case "supplier_ledger":
      case "supplier_payment": {
        if (!cmd.supplierName) { ask(cmd, "supplierName", "কোন supplier/plant? নাম বলুন।"); return }
        const matches = await findSupplier(cmd.supplierName)
        if (matches.length !== 1) { say(matches.length ? `একই নামে ${matches.length}টা supplier আছে, পুরা নাম বলুন।` : `"${cmd.supplierName}" supplier পেলাম না।`); return }
        const sup = matches[0]!
        if (cmd.intent === "delete_supplier") { setPending({ confirmations: 2, summary: `⚠️ DELETE: supplier "${sup.name}" বন্ধ করে দেবো?`, run: async () => { await updateSupplier(sup._id, { status: "inactive" }); return `✅ ${sup.name} delete (বন্ধ) হয়েছে।` } }); return }
        if (cmd.intent === "supplier_ledger") { const b = await fetchSupplierBalance(sup._id).catch(() => null); say(b ? `${sup.name} হিসাব:\n${JSON.stringify(b).slice(0, 400)}` : `${sup.name}-এর balance পেলাম না।`); return }
        if (!cmd.amountTaka) { ask(cmd, "amountTaka", `${sup.name}-কে কত টাকা দেবেন?`); return }
        const purchases = await fetchPurchases({ supplierId: sup._id })
        const duePurchase = purchases.find((x) => x.amountDuePoisha > 0)
        if (!duePurchase) { say(`${sup.name}-এর কোনো বাকি কেনা নাই।`); return }
        setPending({ summary: `Supplier payment save করবো?\n• ${sup.name}\n• টাকা: ${taka(cmd.amountTaka)}\n• বাকি ছিল: ${formatTaka(duePurchase.amountDuePoisha, "bn")}`, run: async () => { await recordPurchasePayment(duePurchase._id, { amountPoisha: poisha(cmd.amountTaka!), method: "cash", idempotencyKey: newIdempotencyKey("ai-suppay") }); return `✅ ${sup.name}-কে ${taka(cmd.amountTaka!)} payment save হয়েছে।` } })
        return
      }
      case "delete_expense": {
        const now = new Date(); const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
        const list = await fetchExpenseList({ month }).catch(() => null)
        const items = (list?.expenses ?? []).filter((e) => e.status === "posted" && (!cmd.amountTaka || e.amountPoisha === poisha(cmd.amountTaka)))
        const exp = items[0]
        if (!exp) { say("এই মাসে মিলিয়ে খরচ পেলাম না। কত টাকার খরচ delete করবেন বলুন।"); return }
        setPending({ confirmations: 2, summary: `⚠️ DELETE খরচ?\n• ${exp.category}: ${formatTaka(exp.amountPoisha, "bn")}${exp.note ? `\n• ${exp.note}` : ""}`, run: async () => { await voidExpense(exp._id, "AI assistant delete"); return "✅ খরচ delete হয়েছে।" } })
        return
      }
      case "staff_list": {
        const staff = await fetchStaff().catch(() => [])
        say(staff.length ? `Staff (${staff.length} জন):\n${staff.map((x) => `• ${x.name} (${x.status}) — আজ বিক্রি ${formatTaka(x.todaySalesAmountPoisha, "bn")}`).join("\n")}` : "কোনো staff নাই। যোগ করতে বলুন: “notun staff Karim, email ..., password ...”")
        return
      }
      case "add_staff": {
        if (!cmd.name) { ask(cmd, "name", "Staff-এর নাম কী?"); return }
        if (!cmd.email) { ask(cmd, "email", `${cmd.name}-এর email কী? Login-এর জন্য লাগবে।`); return }
        if (!cmd.note) { ask(cmd, "note", `${cmd.name}-এর login password কী হবে? (কমপক্ষে 12 অক্ষর)`); return }
        setPending({ summary: `নতুন staff যোগ করবো?\n• ${cmd.name}\n• Email: ${cmd.email}`, run: async () => { await createStaff({ name: cmd.name!, email: cmd.email!, password: cmd.note!, phone: cmd.phone }); return `✅ Staff ${cmd.name} যোগ হয়েছে।` } })
        return
      }
      case "remove_staff": {
        if (!cmd.name) { ask(cmd, "name", "কোন staff delete করবো? নাম বলুন।"); return }
        const staff = await fetchStaff().catch(() => [])
        const m = staff.filter((x) => x.name.toLowerCase().includes(cmd.name!.toLowerCase()))
        if (m.length !== 1) { say(m.length ? `একই নামে ${m.length} জন staff আছে।` : `"${cmd.name}" staff পেলাম না।`); return }
        setPending({ confirmations: 2, summary: `⚠️ DELETE staff "${m[0]!.name}"? তার পুরনো বিক্রির হিসাব থাকবে।`, run: async () => { await removeStaff(m[0]!.userId); return `✅ Staff ${m[0]!.name} delete হয়েছে।` } })
        return
      }
      case "van_list": {
        const v = await fetchVanTrips().catch(() => null)
        say(v?.trips.length ? `Van trip (${v.trips.length}টা):\n${v.trips.slice(0, 5).map((t) => `• ${t.driverName ?? "Van"} — ${t.status}`).join("\n")}` : "কোনো van trip নাই। শুরু করতে বলুন: “van e 20ta Delta pathao”")
        return
      }
      case "van_start": {
        if (!cmd.quantity) { ask(cmd, "quantity", "Van-এ কয়টা গ্যাস দেবো?"); return }
        if (!cmd.brand) { ask(cmd, "brand", "কোন brand-এর গ্যাস van-এ যাবে?"); return }
        setPending({ summary: `Van trip শুরু করবো?\n• ${cmd.brand} × ${cmd.quantity}টা`, run: async () => { const pr = await ensureProduct(cmd); if (!pr) return "Product পেলাম না।"; await startVanTrip({ items: [{ productId: pr._id, loadedQty: cmd.quantity! }], idempotencyKey: newIdempotencyKey("ai-van") }); return `✅ Van trip শুরু: ${cmd.brand} ${cmd.quantity}টা।` } })
        return
      }
      case "customer_ledger": {
        if (!cmd.customerName) { ask(cmd, "customerName", "কোন customer-এর ledger? নাম বলুন।"); return }
        const matches = await findCustomer(cmd.customerName)
        if (matches.length !== 1) { say("Customer ঠিকমতো পেলাম না, পুরা নাম বলুন।"); return }
        const c = matches[0]!
        const [sales, pays] = await Promise.all([fetchCustomerSales(c._id).catch(() => null), fetchCustomerPayments(c._id).catch(() => null)])
        say(`${c.name} ledger:\n• বাকি: ${formatTaka(c.outstandingDuePoisha ?? 0, "bn")}\n• বিক্রি: ${sales ? JSON.stringify(sales).slice(0, 300) : "—"}\n• Payment: ${pays ? JSON.stringify(pays).slice(0, 300) : "—"}`)
        return
      }
      case "opening_due_payment": {
        if (!cmd.customerName) { ask(cmd, "customerName", "কার আগের বাকি নেবো? নাম বলুন।"); return }
        if (!cmd.amountTaka) { ask(cmd, "amountTaka", "কত টাকা আগের বাকি পাইছেন?"); return }
        const matches = await findCustomer(cmd.customerName)
        if (matches.length !== 1) { say("Customer ঠিকমতো পেলাম না।"); return }
        const c = matches[0]!
        setPending({ summary: `আগের বাকি payment save করবো?\n• ${c.name}: ${taka(cmd.amountTaka)}`, run: async () => { await recordOpeningDuePayment(c._id, { amountPoisha: poisha(cmd.amountTaka!), method: "cash", idempotencyKey: newIdempotencyKey("ai-opening") }); return `✅ ${c.name}-এর আগের বাকি ${taka(cmd.amountTaka!)} save হয়েছে।` } })
        return
      }
      case "query_settings": {
        const profile = await fetchBusinessProfile().catch(() => null)
        const s = profile?.settings ?? {}
        say(
          `আপনার settings:\n• Delivery charge: ${formatTaka(s.deliveryChargePoisha ?? 0, "bn")}\n` +
          `• Low-stock সীমা: ${formatCount(s.lowStockThreshold ?? 10, "bn")}টা (এর কম হলে সতর্ক করবো)\n` +
          `• Offer: ${s.offerNote ? s.offerNote : "কিছু লেখা নাই"}\n` +
          `বদলাতে বলুন: “এখন থেকে delivery charge 60 টাকা”`
        )
        return
      }
      case "settings_update": {
        const profile = await fetchBusinessProfile().catch(() => null)
        const cur = profile?.settings ?? {}
        if (cmd.settingKey === "delivery_charge") {
          const value = typeof cmd.settingValue === "number" ? cmd.settingValue : cmd.amountTaka
          if (value === undefined || value < 0) { ask(cmd, "amountTaka", "Delivery charge কত টাকা হবে? যেমন: 60"); return }
          setPending({
            summary: `Delivery charge বদলাবো?\n• এখন: ${formatTaka(cur.deliveryChargePoisha ?? 0, "bn")} → নতুন: ${taka(value)}`,
            run: async () => {
              await updateBusinessProfile({ settings: { deliveryChargePoisha: poisha(value) } })
              return `✅ Delivery charge এখন ${taka(value)}।`
            },
          })
          return
        }
        if (cmd.settingKey === "low_stock_threshold") {
          const value = typeof cmd.settingValue === "number" ? cmd.settingValue : cmd.quantity
          if (!value || value < 1 || value > 1000) { ask(cmd, "quantity", "Stock কয়টার কম হলে সতর্ক করবো? যেমন: 5"); return }
          setPending({
            summary: `Low-stock সীমা বদলাবো?\n• এখন: ${formatCount(cur.lowStockThreshold ?? 10, "bn")}টা → নতুন: ${formatCount(value, "bn")}টা`,
            run: async () => {
              await updateBusinessProfile({ settings: { lowStockThreshold: value } })
              return `✅ Stock ${formatCount(value, "bn")}টার কম হলে সতর্ক করবো।`
            },
          })
          return
        }
        if (cmd.settingKey === "offer_note") {
          const note = (typeof cmd.settingValue === "string" ? cmd.settingValue : cmd.note)?.trim()
          if (!note) { ask(cmd, "note", "Offer-এ কী লিখবো? যেমন: 2টা নিলে delivery free"); return }
          setPending({
            summary: `Offer লিখে save করবো?\n• ${note}`,
            run: async () => {
              await updateBusinessProfile({ settings: { offerNote: note.slice(0, 200) } })
              return `✅ Offer save হয়েছে: ${note}`
            },
          })
          return
        }
        say("কোন setting বদলাবেন? যেমন: “এখন থেকে delivery charge 60 টাকা”")
        return
      }
      case "business_update": {
        if (!cmd.name) { ask(cmd, "name", "Business-এর নতুন নাম কী হবে?"); return }
        setPending({ summary: `Business-এর নাম বদলাবো?\n• নতুন নাম: ${cmd.name}`, run: async () => { await updateBusinessProfile({ name: cmd.name }); return `✅ Business-এর নাম এখন ${cmd.name}।` } })
        return
      }
      case "report_month": {
        await prepare({ ...cmd, intent: "query_today" })
        return
      }
      default:
        if (cmd.brand) { await prepare({ ...cmd, intent: "query_stock" }); return }
        say( "আমি আপনার GasHisab-এর সবকিছু জানি — brand, stock, বাকি, customer, supplier, refill, লাভ। এভাবে জিজ্ঞেস করুন:\n• “ki ki brand ace?”\n• “আজকের হিসাব” / “বাকি list” / “stock কত আছে?”\n• বিক্রি: “Rahim ke 2ta gas dilam 2900 taka, 1000 baki”\nসব জানতে লিখুন: help"
        )
    }
  }

  async function submit(text: string) {
    const trimmed = text.trim()
    if (!trimmed || busy) return
    setMessages((m) => [...m, { from: "dealer", text: trimmed }])
    setInput("")
    if (slot) {
      const cmd = { ...slot.cmd }
      const low = trimmed.toLowerCase()
      if (slot.field === "bucket") cmd.bucket = low.includes("refill") || low.includes("রিফিল") ? "refill" : "new"
      else if (slot.field === "quantity") cmd.quantity = Number(low.match(/\d+/)?.[0]) || undefined
      else if (slot.field === "amountTaka" || slot.field === "priceTaka") (cmd as Record<string, unknown>)[slot.field] = Number(low.replace(/[^0-9.]/g, "")) || undefined
      else if (slot.field === "brand") cmd.brand = parseCommand(trimmed).brand ?? low.replace(/[^a-z ]/g, "").trim()
      else (cmd as Record<string, unknown>)[slot.field] = trimmed
      setSlot(null)
      setBusy(true)
      try { await prepare(cmd) } catch (error) { say(error instanceof ApiError ? `হয় নাই: ${error.message}` : "Server-এর সাথে যোগাযোগ হয় নাই।") } finally { setBusy(false) }
      return
    }
    setPending(null)
    setBusy(true)
    try {
      // Real AI conversation first (backend LLM). If no key is configured
      // on the server (503) or AI is down, fall back to the rule parser —
      // the assistant must never break.
      const parsed = parseCommand(trimmed)
      const clearCommand = !["unknown", "greeting", "help"].includes(parsed.intent) || (parsed.intent === "unknown" && !!parsed.brand)
      if (clearCommand) {
        await prepare(parsed)
        return
      }
      let handled = false
      try {
        const d = await fetchDashboard().catch(() => null)
        const context = d
          ? `আজ বিক্রি ${d.today.sales.totalPoisha / 100} টাকা, নগদ ${d.today.sales.paidPoisha / 100} টাকা, মোট বাকি ${d.customerDue.outstandingDuePoisha / 100} টাকা (${d.customerDue.customersWithDue} জন), ভরা stock ${d.stock.fullQty + d.stock.newQty}টা, খালি ${d.stock.emptyQty}টা`
          : undefined
        const history = messages.filter((m, i) => !(i === 0 && m.from === "assistant")).slice(-8).map((m) => ({
          role: (m.from === "dealer" ? "user" : "assistant") as "user" | "assistant",
          content: m.text,
        }))
        const ai = await askAiAssistant({ message: trimmed, history, context })
        if (ai.reply) say(ai.reply)
        if (ai.action?.intent) {
          const a = ai.action
          await prepare({
            intent: a.intent as ParsedCommand["intent"],
            raw: trimmed,
            customerName: a.customerName ?? undefined,
            supplierName: a.supplierName ?? undefined,
            phone: a.phone ?? undefined,
            quantity: a.quantity ?? undefined,
            amountTaka: a.amountTaka ?? undefined,
            dueTaka: a.dueTaka ?? undefined,
            paidTaka: a.paidTaka ?? undefined,
            sizeKg: a.sizeKg ?? undefined,
            brand: a.brand ?? undefined,
            name: a.name ?? undefined,
            email: a.email ?? undefined,
            address: a.address ?? undefined,
            priceTaka: a.priceTaka ?? undefined,
            bucket: a.bucket ?? undefined,
            newName: a.newName ?? undefined,
            note: a.note ?? undefined,
            settingKey: (a.settingKey as ParsedCommand["settingKey"]) ?? undefined,
            settingValue: a.settingValue ?? undefined,
          })
        }
        handled = true
      } catch (e) {
        handled = false
        say("AI এখন একটু ব্যস্ত, নিজের হিসাব থেকে উত্তর দিচ্ছি।")
      }
      if (!handled) await prepare(parsed)
    } catch (error) {
      say(
        error instanceof ApiError
          ? `হয় নাই: ${error.message}`
          : "Server-এর সাথে যোগাযোগ হয় নাই। Internet check করে আবার বলুন।"
      )
    } finally {
      setBusy(false)
    }
  }

  async function confirm() {
    if (!pending || busy) return
    if ((pending.confirmations ?? 1) > 1) {
      setPending({ ...pending, confirmations: 1 })
      say("⚠️ সত্যিই delete করবেন? নিশ্চিত হলে আবার “হ্যাঁ, save করো” চাপুন।")
      return
    }
    setBusy(true)
    try {
      const result = await pending.run()
      setPending(null)
      say(result)
    } catch (error) {
      say(
        error instanceof ApiError
          ? `Save হয় নাই: ${error.message}`
          : "Save হয় নাই। Internet check করে আবার “হ্যাঁ” চাপুন।"
      )
    } finally {
      setBusy(false)
    }
  }

  function listen() {
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string
        interimResults: boolean
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void
        onend: () => void
        onerror: () => void
        start: () => void
      }
      webkitSpeechRecognition?: never
    }
    const Recognition = w.SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: typeof w.SpeechRecognition }).webkitSpeechRecognition
    if (!Recognition) {
      say("এই phone/browser-এ voice কাজ করে না। লিখে বলুন, অথবা Chrome ব্যবহার করুন।")
      return
    }
    const recognition = new Recognition()
    recognition.lang = "bn-BD"
    recognition.interimResults = false
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript ?? ""
      if (transcript) void submit(transcript)
    }
    recognition.onend = () => setListening(false)
    recognition.onerror = () => setListening(false)
    setListening(true)
    recognition.start()
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed right-4 bottom-24 z-50 flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-4 text-base font-bold text-white shadow-xl lg:bottom-6"
        aria-label="AI assistant খুলুন"
      >
        <Bot className="h-6 w-6" />
        AI সহকারী
      </button>
    )
  }

  return (
    <div className="fixed right-3 bottom-24 z-50 flex max-h-[75vh] w-[min(94vw,420px)] flex-col overflow-hidden rounded-3xl border bg-background shadow-2xl lg:bottom-6">
      <div className="flex items-center justify-between bg-emerald-600 px-4 py-3 text-white">
        <div className="flex items-center gap-2 font-bold">
          <Bot className="h-5 w-5" /> AI সহকারী
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={voiceReply ? "Voice reply বন্ধ করুন" : "Voice reply চালু করুন"}
            onClick={() => {
              const next = !voiceReply
              setVoiceReply(next)
              voiceRef.current = next
              if (!next && "speechSynthesis" in window) window.speechSynthesis.cancel()
            }}
            className="rounded-full p-1"
          >
            {voiceReply ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
          </button>
          <button type="button" onClick={() => setOpen(false)} aria-label="বন্ধ করুন" className="rounded-full p-1">
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div ref={scrollRef} className="flex flex-1 flex-col gap-2 overflow-y-auto p-3">
        {messages.map((m, i) => (
          <div
            key={i}
            className={
              m.from === "dealer"
                ? "max-w-[85%] self-end rounded-2xl bg-emerald-600 px-3 py-2 whitespace-pre-line text-white"
                : "max-w-[85%] self-start rounded-2xl bg-muted px-3 py-2 whitespace-pre-line"
            }
          >
            {m.text}
          </div>
        ))}
        {busy && <div className="self-start rounded-2xl bg-muted px-3 py-2">একটু অপেক্ষা করুন…</div>}
        {pending && (
          <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-3 whitespace-pre-line text-amber-950">
            <div>{pending.summary}</div>
            <div className="mt-1 text-sm">ভুল হিসাব যাতে না হয়, তাই আপনার “হ্যাঁ” লাগবে।</div>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void confirm()}
                className="flex-1 rounded-xl bg-emerald-600 px-4 py-3 text-base font-bold text-white disabled:opacity-50"
              >
                হ্যাঁ, save করো
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setPending(null)
                  say("ঠিক আছে, save করি নাই। আবার বলুন।")
                }}
                className="flex-1 rounded-xl border px-4 py-3 text-base font-bold disabled:opacity-50"
              >
                না, বাতিল
              </button>
            </div>
          </div>
        )}
      </div>

      {slot?.options && (
        <div className="flex flex-wrap gap-2 px-3 pb-2">
          {slot.options.map((o) => (
            <button key={o} type="button" disabled={busy} onClick={() => void submit(o)} className="rounded-full bg-emerald-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{o}</button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-1.5 px-3 pb-2">
        {QUICK.map((q) => (
          <button
            key={q}
            type="button"
            disabled={busy}
            onClick={() => void submit(q)}
            className="rounded-full border px-2.5 py-1 text-xs disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      <form
        className="flex items-center gap-2 border-t p-3"
        onSubmit={(e) => {
          e.preventDefault()
          void submit(input)
        }}
      >
        <button
          type="button"
          onClick={listen}
          aria-label="Voice-এ বলুন"
          className={`rounded-full p-3 text-white ${listening ? "animate-pulse bg-red-500" : "bg-emerald-600"}`}
        >
          <Mic className="h-5 w-5" />
        </button>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="বাংলায় লিখুন…"
          className="min-w-0 flex-1 rounded-xl border px-3 py-3 text-base"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          aria-label="পাঠান"
          className="rounded-full bg-emerald-600 p-3 text-white disabled:opacity-50"
        >
          <Send className="h-5 w-5" />
        </button>
      </form>
    </div>
  )
}
