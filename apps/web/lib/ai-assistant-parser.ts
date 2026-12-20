/**
 * Deterministic Bangla / Banglish parser for the GasHisab AI assistant.
 * No paid AI API: dealer speech/text is parsed with rules, shown back in
 * simple Bangla, and saved ONLY after the dealer taps confirm.
 * Money stays in taka here; callers convert to integer poisha.
 */

export type AssistantIntent =
  | "sale"
  | "payment"
  | "expense"
  | "purchase"
  | "refill_dispatch"
  | "refill_receive"
  | "add_customer"
  | "query_today"
  | "query_stock"
  | "query_due"
  | "unknown"

export interface ParsedCommand {
  intent: AssistantIntent
  raw: string
  customerName?: string
  supplierName?: string
  phone?: string
  quantity?: number
  /** Total amount in taka (sale total / payment / expense / purchase). */
  amountTaka?: number
  dueTaka?: number
  paidTaka?: number
  sizeKg?: number
  note?: string
}

const BN_DIGITS = "০১২৩৪৫৬৭৮৯"
const WORD_NUMBERS: Record<string, number> = {
  "এক": 1, "দুই": 2, "তিন": 3, "চার": 4, "পাঁচ": 5, "ছয়": 6, "সাত": 7, "আট": 8, "নয়": 9, "দশ": 10,
  ek: 1, dui: 2, tin: 3, char: 4, pach: 5, pãch: 5, choy: 6, sat: 7, at: 8, noy: 9, dosh: 10,
}

export function normalize(text: string): string {
  return text
    .replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)))
    .replace(/,/g, "")
    .trim()
}

function wordNumberBefore(text: string, units: string[]): number | undefined {
  for (const [word, value] of Object.entries(WORD_NUMBERS)) {
    for (const unit of units) {
      if (text.includes(`${word}${unit}`) || new RegExp(`(^|\\s)${word}\\s+${unit}`).test(text)) return value
    }
  }
  return undefined
}

function numbersIn(text: string): number[] {
  return [...text.matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]))
}

function amountNear(text: string, keywords: string[]): number | undefined {
  for (const kw of keywords) {
    const before = new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(?:taka|টাকা)?\\s*${kw}`)
    const after = new RegExp(`${kw}\\s*(\\d+(?:\\.\\d+)?)`)
    const m = text.match(before) ?? text.match(after)
    if (m) return Number(m[1])
  }
  return undefined
}

const has = (text: string, words: string[]) => words.some((w) => text.includes(w))

function extractName(text: string): string | undefined {
  // "Rahim ke ...", "রহিমকে ...", "রহিম কে ..."
  const ke =
    text.match(/^([^\d\s]+(?:\s+[^\d\s]+)?)\s+ke\b/) ??
    text.match(/^([^\d\s]+?)(?:কে|রে)(?:\s|$)/)
  if (ke && !has(ke[1]!, ["gas", "গ্যাস", "ajke", "আজকে", "stock", "স্টক"])) {
    return ke[1]!.trim()
  }
  const customer = text.match(/(?:customer|কাস্টমার)\s+([^\d\s]+(?:\s+[^\d\s]+)?)/)
  if (customer) return customer[1]!.replace(/\s+(phone|mobile|ফোন|মোবাইল).*$/, "").trim()
  // "Rahim 1000 taka dilo" / "রহিম ১০০০ টাকা দিলো"
  const payer = text.match(/^([^\d\s]+(?:\s+[^\d\s]+)?)\s+\d/)
  if (payer && !has(payer[1]!, ["ajke", "আজকে", "stock", "স্টক", "van", "ভ্যান"])) {
    return payer[1]!.trim()
  }
  return undefined
}

export function parseCommand(input: string): ParsedCommand {
  const raw = input.trim()
  const text = normalize(raw).toLowerCase()
  const phone = text.match(/01[3-9]\d{8}/)?.[0]
  const sizeKg = Number(text.match(/(\d+(?:\.\d+)?)\s*(?:kg|কেজি)/)?.[1]) || undefined
  const qtyMatch = text.match(/(\d+)\s*(?:ta|টা|ti|টি|pis|piece)(?![a-z\u0980-\u09ff])/)
  const quantity =
    (qtyMatch ? Number(qtyMatch[1]) : undefined) ??
    wordNumberBefore(text, ["ta", "টা", "ti", "টি"])
  const dueTaka = amountNear(text, ["baki", "বাকি", "due"])
  const paidTaka = amountNear(text, ["paid", "paisi", "পাইছি", "nogod", "নগদ"])
  const takaAmounts = [...text.matchAll(/(\d+(?:\.\d+)?)\s*(?:taka|টাকা)/g)].map((m) => Number(m[1]))
  const mainAmount = takaAmounts.find((a) => a !== dueTaka && a !== paidTaka) ?? takaAmounts[0]
  const base = { raw, phone, sizeKg, quantity, dueTaka, paidTaka }

  if (has(text, ["stock", "স্টক", "koto ache", "কত আছে", "koyta ache", "কয়টা আছে"]) && !has(text, ["dilam", "দিলাম", "kinlam", "কিনলাম"])) {
    return { ...base, intent: "query_stock" }
  }
  if (has(text, ["ajker hisab", "আজকের হিসাব", "ajke koto", "আজকে কত", "report", "রিপোর্ট", "hisab dao", "হিসাব দাও"])) {
    return { ...base, intent: "query_today" }
  }
  if (has(text, ["mot baki", "মোট বাকি", "baki koto", "বাকি কত", "kar baki", "কার বাকি"])) {
    return { ...base, intent: "query_due", customerName: extractName(text) }
  }
  if (has(text, ["khali patha", "খালি পাঠা", "plant e patha", "প্লান্টে পাঠা", "refill patha", "রিফিল পাঠা"])) {
    return { ...base, intent: "refill_dispatch" }
  }
  if (has(text, ["full asche", "ভরা আসছে", "full paisi", "ভরা পাইছি", "refill asche", "রিফিল আসছে", "plant theke asche", "প্লান্ট থেকে আসছে"])) {
    return { ...base, intent: "refill_receive" }
  }
  if (has(text, ["kinlam", "কিনলাম", "kena holo", "কেনা হলো", "purchase", "পারচেজ"])) {
    const supplier = text.match(/([^\d\s]+(?:\s+[^\d\s]+)?)\s+(?:theke|থেকে)/)?.[1]
    return { ...base, intent: "purchase", amountTaka: mainAmount, supplierName: supplier }
  }
  if (has(text, ["notun customer", "নতুন কাস্টমার", "customer add", "কাস্টমার যোগ", "customer kholo", "কাস্টমার খোলো"])) {
    return { ...base, intent: "add_customer", customerName: extractName(text) }
  }
  if (has(text, ["khoroch", "খরচ", "vara", "ভাড়া", "bill dilam", "বিল দিলাম", "tel kinlam", "তেল"])) {
    return { ...base, intent: "expense", amountTaka: mainAmount, note: raw }
  }
  if (has(text, ["gas dilam", "গ্যাস দিলাম", "bikri", "বিক্রি", "gas disi", "গ্যাস দিছি"]) || (quantity && has(text, ["dilam", "দিলাম", "disi", "দিছি"]))) {
    return { ...base, intent: "sale", amountTaka: mainAmount, customerName: extractName(text) }
  }
  if (has(text, ["taka dilo", "টাকা দিলো", "taka dise", "টাকা দিছে", "baki dilo", "বাকি দিলো", "payment dilo", "পেমেন্ট দিলো", "taka paisi", "টাকা পাইছি"])) {
    return { ...base, intent: "payment", amountTaka: mainAmount, customerName: extractName(text) }
  }
  // Bare "Rahim ke 2ta 2900 taka" reads as a sale.
  if (quantity && mainAmount) {
    return { ...base, intent: "sale", amountTaka: mainAmount, customerName: extractName(text) }
  }
  void numbersIn
  return { ...base, intent: "unknown" }
}
