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
import { Bot, Mic, Send, Sparkles, Volume2, VolumeX, X } from "lucide-react"
import {
  ApiError,
  createCustomer,
  createExpense,
  createPurchase,
  createSale,
  dispatchRefillBatch,
  fetchCustomerSales,
  fetchCustomers,
  fetchDashboard,
  fetchExpenseCategories,
  fetchProducts,
  fetchRefillBatches,
  fetchBusinesses,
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
}

const QUICK: { label: string; text: string; grad: string }[] = [
  { label: "📊 আজকের হিসাব", text: "আজকের হিসাব দাও", grad: "from-violet-600 to-fuchsia-500" },
  { label: "📦 স্টক কত?", text: "stock কত আছে?", grad: "from-orange-500 to-amber-400" },
  { label: "💰 মোট বাকি", text: "মোট বাকি কত?", grad: "from-rose-600 to-red-400" },
  { label: "📅 এই মাসের রিপোর্ট", text: "এই মাসের পুরা হিসাব দাও — বিক্রি, খরচ, লাভ", grad: "from-sky-500 to-cyan-400" },
  { label: "🛒 বিক্রি লিখুন", text: "Rahim ke 2ta gas dilam 2900 taka, 1000 baki", grad: "from-emerald-600 to-teal-400" },
  { label: "🧾 খরচ লিখুন", text: "van vara 500 taka khoroch", grad: "from-indigo-500 to-violet-400" },
]

const taka = (t: number) => formatTaka(Math.round(t * 100), "bn")
const poisha = (t: number) => Math.round(t * 100)

function pickProduct(products: Product[], sizeKg?: number): Product | undefined {
  const cylinders = products.filter((p) => p.kind !== "accessory" && p.status === "active")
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
  const [speakOn, setSpeakOn] = React.useState(false)
  const speakRef = React.useRef(false)
  const [pending, setPending] = React.useState<PendingAction | null>(null)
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

  // The mobile bottom bar's centre AI button opens the assistant
  // through this event (its own FAB below is desktop-only now, so the
  // phone has exactly one AI entry point — the pulsing centre tab).
  React.useEffect(() => {
    const openAssistant = () => setOpen(true)
    window.addEventListener("gh-open-ai", openAssistant)
    return () => window.removeEventListener("gh-open-ai", openAssistant)
  }, [])

  const say = (text: string) => {
    setMessages((m) => [...m, { from: "assistant", text }])
    if (speakRef.current && "speechSynthesis" in window) {
      const utterance = new SpeechSynthesisUtterance(text.replace(/[✅•\n]/g, " "))
      utterance.lang = "bn-BD"
      utterance.rate = 0.95
      window.speechSynthesis.cancel()
      window.speechSynthesis.speak(utterance)
    }
  }

  async function prepare(cmd: ParsedCommand): Promise<void> {
    switch (cmd.intent) {
      case "query_today": {
        const d = await fetchDashboard()
        say(
          `আজকের হিসাব:\n• বিক্রি: ${formatCount(d.today.sales.count, "bn")}টা, ${formatTaka(d.today.sales.totalPoisha, "bn")}\n• নগদ পাইছেন: ${formatTaka(d.today.sales.paidPoisha, "bn")}\n• আজকের বাকি: ${formatTaka(d.today.sales.duePoisha, "bn")}\n• মোট বাকি: ${formatTaka(d.customerDue.outstandingDuePoisha, "bn")}`
        )
        return
      }
      case "query_stock": {
        const d = await fetchDashboard()
        say(
          `Stock:\n• ভরা গ্যাস: ${formatCount(d.stock.fullQty + d.stock.newQty, "bn")}টা\n• খালি বোতল: ${formatCount(d.stock.emptyQty, "bn")}টা\n• নষ্ট/বাদ: ${formatCount(d.stock.damagedQty + d.stock.rejectedQty, "bn")}টা`
        )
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
        const product = pickProduct(products, cmd.sizeKg)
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
        const product = pickProduct(products, cmd.sizeKg)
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
        const product = pickProduct(products, cmd.sizeKg)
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
      default:
        say(
          "বুঝতে পারলাম না। এভাবে বলুন:\n• “Rahim ke 2ta gas dilam 2900 taka, 1000 baki”\n• “Rahim 1000 taka dilo”\n• “van vara 500 taka khoroch”\n• “আজকের হিসাব দাও”"
        )
    }
  }

  /**
   * Live AI first: POST /api/ai/chat (server LLM with the dealer's own
   * data as context). A proposed action in a supported intent goes
   * through the same confirm-before-save flow as the rule parser.
   * Any failure (no key, timeout) returns false -> parser fallback,
   * so the assistant never breaks.
   */
  async function askLiveAi(text: string): Promise<boolean> {
    try {
      const businesses = await fetchBusinesses()
      const businessId = businesses[0]?._id
      if (!businessId) return false
      const history = messages.slice(-6).map((m) => ({
        role: m.from === "dealer" ? "user" : "assistant",
        content: m.text,
      }))
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json", "x-business-id": businessId },
        body: JSON.stringify({ message: text, history }),
        signal: AbortSignal.timeout(35000),
      })
      if (!res.ok) return false
      const data = (await res.json()) as {
        reply?: string
        action?: Record<string, unknown> | null
      }
      const supported = [
        "sale", "payment", "expense", "purchase", "refill_dispatch",
        "refill_receive", "add_customer", "query_today", "query_stock", "query_due",
      ]
      const action = data.action
      if (action && typeof action.intent === "string" && supported.includes(action.intent)) {
        const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined)
        const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : undefined)
        await prepare({
          intent: action.intent as ParsedCommand["intent"],
          raw: text,
          customerName: str(action.customerName) ?? str(action.name),
          supplierName: str(action.supplierName),
          phone: str(action.phone),
          quantity: num(action.quantity),
          amountTaka: num(action.amountTaka),
          dueTaka: num(action.dueTaka),
          paidTaka: num(action.paidTaka),
          sizeKg: num(action.sizeKg),
          note: str(action.note),
        })
        return true
      }
      if (data.reply?.trim()) {
        say(data.reply.trim())
        return true
      }
      return false
    } catch {
      return false
    }
  }

  async function submit(text: string) {
    const trimmed = text.trim()
    if (!trimmed || busy) return
    setMessages((m) => [...m, { from: "dealer", text: trimmed }])
    setInput("")
    setPending(null)
    setBusy(true)
    try {
      const handled = await askLiveAi(trimmed)
      if (!handled) await prepare(parseCommand(trimmed))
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
        className="fixed right-4 bottom-6 z-50 hidden items-center gap-2 rounded-full bg-[linear-gradient(120deg,#6d28d9,#059669)] px-5 py-4 text-base font-black text-white shadow-[0_18px_40px_-12px_rgb(109_40_217/0.7)] ring-1 ring-white/40 transition hover:-translate-y-0.5 lg:flex"
        aria-label="AI assistant খুলুন"
      >
        <Bot className="h-6 w-6" />
        AI সহকারী
      </button>
    )
  }

  return (
    <div className="fixed right-3 bottom-24 z-50 flex max-h-[75vh] w-[min(94vw,420px)] flex-col overflow-hidden rounded-3xl border bg-background shadow-2xl lg:bottom-6">
      <div className="flex items-center justify-between bg-[linear-gradient(120deg,#6d28d9,#059669)] px-4 py-3 text-white">
        <div className="flex items-center gap-2 font-black">
          <span className="grid size-9 place-items-center rounded-full bg-white/20 ring-1 ring-white/40">
            <Sparkles className="h-5 w-5" />
          </span>
          <span>
            AI সহকারী
            <span className="block text-[11px] font-bold text-emerald-100">বাংলায় বলুন, হিসাব আমি লিখবো</span>
          </span>
        </div>
        <span className="flex items-center gap-1">
          <button
            type="button"
            aria-label={speakOn ? "Voice বন্ধ করুন" : "Voice চালু করুন"}
            onClick={() => {
              const next = !speakOn
              setSpeakOn(next)
              speakRef.current = next
              if (!next && "speechSynthesis" in window) window.speechSynthesis.cancel()
            }}
            className="rounded-full bg-white/15 p-2 ring-1 ring-white/30"
          >
            {speakOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
          <button type="button" onClick={() => setOpen(false)} aria-label="বন্ধ করুন" className="rounded-full bg-white/15 p-2 ring-1 ring-white/30">
            <X className="h-4 w-4" />
          </button>
        </span>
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

      <div className="flex flex-wrap gap-1.5 px-3 pb-2">
        {QUICK.map((q) => (
          <button
            key={q.label}
            type="button"
            disabled={busy}
            onClick={() => void submit(q.text)}
            className={`rounded-full bg-gradient-to-r ${q.grad} px-3 py-1.5 text-xs font-black text-white shadow transition hover:-translate-y-0.5 disabled:opacity-50`}
          >
            {q.label}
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
