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
  | "query_due_list"
  | "query_low_stock"
  | "query_profit"
  | "query_brands"
  | "query_price"
  | "stock_add" | "stock_remove" | "add_product" | "delete_product" | "price_change"
  | "edit_customer" | "delete_customer" | "add_supplier" | "delete_supplier" | "supplier_payment"
  | "delete_expense" | "staff_list" | "add_staff" | "remove_staff" | "van_list" | "van_start"
  | "customer_ledger" | "supplier_ledger" | "business_update" | "settings_update" | "query_settings" | "opening_due_payment" | "report_month"
  | "help"
  | "greeting"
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
  /** LPG brand hint, e.g. "bashundhara" — matched against product.brand. */
  brand?: string
  note?: string
  name?: string
  email?: string
  address?: string
  priceTaka?: number
  bucket?: string
  priceKind?: "buy" | "sale" | "both"
  newName?: string
  /** Dealer settings change by Bangla command (delivery charge etc.). */
  settingKey?: "delivery_charge" | "low_stock_threshold" | "offer_note"
  settingValue?: number | string
}

const BN_DIGITS = "০১২৩৪৫৬৭৮৯"
const WORD_NUMBERS: Record<string, number> = {
  "এক": 1, "দুই": 2, "তিন": 3, "চার": 4, "পাঁচ": 5, "ছয়": 6, "সাত": 7, "আট": 8, "নয়": 9, "দশ": 10,
  ek: 1, dui: 2, tin: 3, char: 4, pach: 5, pãch: 5, choy: 6, sat: 7, at: 8, noy: 9, dosh: 10,
}

export const LPG_BRANDS: Record<string, string[]> = {
  bashundhara: ["bashundhara", "বসুন্ধরা", "bosundhara"],
  jamuna: ["jamuna", "যমুনা"],
  omera: ["omera", "ওমেরা"],
  beximco: ["beximco", "বেক্সিমকো"],
  orion: ["orion", "ওরিয়ন"],
  totalgaz: ["totalgaz", "total gas", "টোটালগ্যাজ", "টোটাল গ্যাস"],
  navana: ["navana", "নাভানা"],
  laugfs: ["laugfs", "লাফস"],
  padma: ["padma", "পদ্মা"],
  meghna: ["meghna", "মেঘনা"],
  delta: ["delta", "ডেল্টা"],
  jmi: ["jmi", "জেএমআই"],
  bm: ["bm energy", "বিএম"],
}

function detectBrand(text: string): string | undefined {
  for (const [brand, aliases] of Object.entries(LPG_BRANDS)) {
    if (aliases.some((a) => text.includes(a))) return brand
  }
  return undefined
}

/** "dui hajar" = 2000, "pachsho" = 500, "tin hajar pachsho" handled as first match. */
function wordAmount(text: string): number | undefined {
  const fixed: Record<string, number> = {
    pachsho: 500, "পাঁচশো": 500, "পাঁচশ": 500, charsho: 400, "চারশো": 400,
    tinsho: 300, "তিনশো": 300, duisho: 200, "দুইশো": 200, eksho: 100, "একশো": 100,
  }
  for (const [w, v] of Object.entries(fixed)) if (text.includes(w)) return v
  for (const [word, value] of Object.entries(WORD_NUMBERS)) {
    if (new RegExp(`(^|\\s)${word}\\s*(hajar|হাজার|hazr)`).test(text)) return value * 1000
    if (new RegExp(`(^|\\s)${word}\\s*(sho|শো|শ)`).test(text)) return value * 100
  }
  if (/(^|\s)(hajar|হাজার)(\s|$)/.test(text)) return 1000
  return undefined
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
  const sizeKg =
    Number(text.match(/(\d+(?:\.\d+)?)\s*(?:kg|কেজি)/)?.[1]) ||
    wordNumberBefore(text, ["kg", "কেজি"]) ||
    (has(text, ["baro kg", "বারো কেজি"]) ? 12 : undefined)
  const qtyMatch = text.match(/(\d+)\s*(?:ta|টা|ti|টি|pis|pcs|pc|piece)(?![a-z\u0980-\u09ff])/)
  const quantity =
    (qtyMatch ? Number(qtyMatch[1]) : undefined) ??
    wordNumberBefore(text, ["ta", "টা", "ti", "টি"])
  const dueTaka = amountNear(text, ["baki", "বাকি", "due"])
  const paidTaka = amountNear(text, ["paid", "paisi", "পাইছি", "nogod", "নগদ", "cash", "ক্যাশ", "bkash", "বিকাশ"])
  const takaAmounts = [...text.matchAll(/(\d+(?:\.\d+)?)\s*(?:taka|টাকা)/g)].map((m) => Number(m[1]))
  const mainAmount =
    takaAmounts.find((a) => a !== dueTaka && a !== paidTaka) ?? takaAmounts[0] ?? wordAmount(text)
  const email = text.match(/[\w.+-]+@[\w-]+\.[\w.]+/)?.[0]
  const base = { raw, phone, sizeKg, quantity, dueTaka, paidTaka, brand: detectBrand(text), email, priceTaka: mainAmount }

  if (/^(hi+|hello|hey|salam|assalamu|আসসালামু|হাই|হ্যালো|কেমন আছো|কেমন আছেন|kemon acho|good morning|good evening|শুভ সকাল|শুভ সন্ধ্যা)[\s!.?]*$/.test(text.trim())) {
    return { ...base, intent: "greeting" }
  }
  if (has(text, ["help", "সাহায্য", "ki ki paro", "কী কী পারো", "ki korte paro", "কী করতে পারো", "tumi ke", "তুমি কে"])) {
    return { ...base, intent: "help" }
  }
  if (has(text, ["brand ace", "brand ache", "ki ki brand", "কী কী brand", "কি কি brand", "brand list", "কোন brand", "kon brand", "brand koto", "brand ki"])) {
    return { ...base, intent: "query_brands" }
  }
  // Price question answered locally from product data, no AI needed:
  // "buy dam koto", "kena dam", "bikri dam koto", "delta dam koto", "dam koto"
  if (
    has(text, ["dam", "দাম", "price", "rate", "রেট"]) &&
    !numbersIn(text).some((n) => n >= 100) &&
    !has(text, ["change", "baraw", "বাড়াও", "komaw", "কমাও", "notun dam", "নতুন দাম"]) &&
    (has(text, ["koto", "কত", "buy", "kena", "কেনা", "bikri", "বিক্রি", "sale", "selling", "purchase"]) || !mainAmount)
  ) {
    const priceKind = has(text, ["buy", "kena", "কেনা", "purchase"])
      ? "buy"
      : has(text, ["bikri", "বিক্রি", "sale", "selling"])
        ? "sale"
        : "both"
    return { ...base, intent: "query_price", priceKind }
  }
  // Dealer settings by Bangla command: "এখন থেকে delivery charge 60 টাকা",
  // "low stock সীমা 5টা করো", "offer লিখে দাও: 2টা নিলে delivery free".
  const isDelivery = has(text, ["delivery charge", "ডেলিভারি চার্জ", "delivery khoroch", "ডেলিভারি খরচ", "home delivery charge"])
  const isLowStockSetting = has(text, ["low stock", "stock sima", "stock সীমা", "কম stock সীমা", "stock kom hole janaw", "stock কম হলে জানাও"])
  const isOffer = has(text, ["offer likhe", "offer লিখে", "offer dao", "অফার দাও", "offer note", "discount note", "ছাড়ের note"])
  if (has(text, ["settings ki", "setting ki", "delivery charge koto", "ডেলিভারি চার্জ কত", "amar settings", "আমার settings"])) {
    return { ...base, intent: "query_settings" }
  }
  if (isDelivery) {
    const value = mainAmount ?? numbersIn(text).find((n) => n > 0 && n <= 100000)
    return { ...base, intent: "settings_update", settingKey: "delivery_charge", settingValue: value, amountTaka: value }
  }
  if (isLowStockSetting && has(text, ["koro", "করো", "set", "sima", "সীমা", "hole", "হলে"])) {
    const value = quantity ?? numbersIn(text).find((n) => n >= 1 && n <= 1000)
    return { ...base, intent: "settings_update", settingKey: "low_stock_threshold", settingValue: value, quantity: value }
  }
  if (isOffer) {
    const note = raw.replace(/^.*?(?:offer|অফার|discount|ছাড়)(?:\s*(?:likhe dao|লিখে দাও|dao|দাও|note))?\s*[:：-]?\s*/i, "").trim()
    return { ...base, intent: "settings_update", settingKey: "offer_note", settingValue: note || undefined, note: note || undefined }
  }
  if (has(text, ["kar kar baki", "কার কার বাকি", "baki list", "বাকি list", "বাকির list", "ke ke baki", "কারা বাকি"])) {
    return { ...base, intent: "query_due_list" }
  }
  if (has(text, ["kom stock", "কম stock", "stock kom", "low stock", "gas kom ache", "গ্যাস কম আছে"])) {
    return { ...base, intent: "query_low_stock" }
  }
  if (has(text, ["labh koto", "লাভ কত", "profit", "লাভ হইছে", "labh hoise", "khoroch koto", "খরচ কত"])) {
    return { ...base, intent: "query_profit" }
  }
  if (has(text, ["stock", "স্টক", "koto ache", "কত আছে", "koyta ache", "কয়টা আছে"]) && !has(text, ["dilam", "দিলাম", "kinlam", "কিনলাম", "add", "jog", "যোগ", "komaw"])) {
    return { ...base, intent: "query_stock" }
  }
  if (has(text, ["maser report", "মাসের report", "monthly report", "maser hisab", "মাসের হিসাব"])) return { ...base, intent: "report_month" }
  if (has(text, ["ajker hisab", "আজকের হিসাব", "ajke koto", "আজকে কত", "report", "রিপোর্ট", "hisab dao", "হিসাব দাও"])) {
    return { ...base, intent: "query_today" }
  }
  if (has(text, ["mot baki", "মোট বাকি", "baki koto", "বাকি কত", "kar baki", "কার বাকি"])) {
    return { ...base, intent: "query_due", customerName: extractName(text) }
  }
  const isDelete = has(text, ["delete", "muche", "মুছে", "bad dao", "বাদ দাও", "remove", "soriye", "সরিয়ে"])
  if (has(text, ["staff list", "staff kara", "কর্মচারী list", "team list"])) return { ...base, intent: "staff_list" }
  if (has(text, ["van list", "van trip", "ভ্যান list", "ajker van"])) return { ...base, intent: "van_list" }
  if (has(text, ["maser report", "মাসের report", "monthly report", "maser hisab", "মাসের হিসাব"])) return { ...base, intent: "report_month" }
  if (isDelete && has(text, ["customer", "কাস্টমার"])) return { ...base, intent: "delete_customer", customerName: extractName(text) }
  if (isDelete && has(text, ["supplier", "plant", "সাপ্লায়ার"])) return { ...base, intent: "delete_supplier", supplierName: extractName(text) }
  if (isDelete && has(text, ["staff", "কর্মচারী"])) return { ...base, intent: "remove_staff", name: extractName(text) }
  if (isDelete && has(text, ["khoroch", "খরচ", "expense"])) return { ...base, intent: "delete_expense", amountTaka: mainAmount }
  if (isDelete && (base.brand || has(text, ["product", "gas", "গ্যাস"]))) return { ...base, intent: "delete_product" }
  if (has(text, ["dam change", "দাম change", "price change", "dam baraw", "দাম বাড়াও", "dam komaw", "notun dam", "নতুন দাম"]) || (base.brand && has(text, ["dam", "দাম", "price"]) && mainAmount)) return { ...base, intent: "price_change" }
  if (has(text, ["stock add", "stock e add", "stock jog", "stock e jog", "pcs add", "ta add koro", "টা add", "add koro", "যোগ করো", "jog koro", "stock baraw", "stock বাড়াও"]) || (base.brand && quantity && has(text, ["add", "jog", "যোগ"]))) return { ...base, intent: "stock_add", bucket: has(text, ["notun", "নতুন", "new bottle"]) ? "new" : has(text, ["refill", "রিফিল"]) ? "refill" : undefined }
  if (has(text, ["stock komaw", "stock theke bad", "stock remove", "stock kom koro"])) return { ...base, intent: "stock_remove" }
  if (has(text, ["notun product", "নতুন product", "product add", "brand add", "নতুন brand"])) return { ...base, intent: "add_product" }
  if (has(text, ["notun supplier", "নতুন supplier", "supplier add", "plant add"])) return { ...base, intent: "add_supplier", supplierName: extractName(text) }
  if (has(text, ["notun staff", "নতুন staff", "staff add", "কর্মচারী যোগ"])) return { ...base, intent: "add_staff", name: extractName(text) }
  if (has(text, ["van pathao", "van start", "ভ্যান পাঠাও", "van e dao"])) return { ...base, intent: "van_start" }
  if (has(text, ["customer ledger", "ledger dao", "হিসাবের খাতা"]) && !has(text, ["supplier"])) return { ...base, intent: "customer_ledger", customerName: extractName(text) }
  if (has(text, ["supplier ledger", "supplier balance", "plant er baki", "supplier ke koto"])) return { ...base, intent: "supplier_ledger", supplierName: extractName(text) }
  if (has(text, ["ager baki", "আগের বাকি", "opening due"])) return { ...base, intent: "opening_due_payment", amountTaka: mainAmount, customerName: extractName(text) }
  if (has(text, ["business er nam", "দোকানের নাম", "shop name change", "business update"])) return { ...base, intent: "business_update", name: raw.replace(/.*(?:nam|নাম)\s*/i, "").trim() }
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
  if (has(text, ["khoroch", "khoroc", "খরচ", "vara", "ভাড়া", "bill dilam", "বিল দিলাম", "tel kinlam", "তেল"])) {
    return { ...base, intent: "expense", amountTaka: mainAmount, note: raw }
  }
  if (has(text, ["gas dilam", "গ্যাস দিলাম", "bikri", "bikkri", "বিক্রি", "gas disi", "গ্যাস দিছি", "gas dilo", "sell korlam"]) || (quantity && has(text, ["dilam", "দিলাম", "disi", "দিছি"]))) {
    return { ...base, intent: "sale", amountTaka: mainAmount, customerName: extractName(text) }
  }
  if (has(text, ["taka dilo", "টাকা দিলো", "taka dise", "টাকা দিছে", "baki dilo", "বাকি দিলো", "payment dilo", "পেমেন্ট দিলো", "taka paisi", "টাকা পাইছি", "taka dilu", "cash dilo", "bkash e dilo", "বিকাশে দিলো", "baki shodh", "বাকি শোধ"])) {
    return { ...base, intent: "payment", amountTaka: mainAmount, customerName: extractName(text) }
  }
  // Bare "Rahim ke 2ta 2900 taka" reads as a sale.
  if (quantity && mainAmount) {
    return { ...base, intent: "sale", amountTaka: mainAmount, customerName: extractName(text) }
  }
  void numbersIn
  return { ...base, intent: "unknown" }
}
