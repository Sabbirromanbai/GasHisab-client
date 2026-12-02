/**
 * GasHisab dashboard translations — ONE dictionary for the whole dashboard,
 * mirroring the landing page's approach (components/landing/i18n.ts).
 * English is the default; the Bangla copy is written in dealer words.
 * Numbers are NOT stored here — they are formatted at render time with
 * formatTaka / formatCount from lib/api.ts, which take the active lang
 * and emit Bengali digits (bn-BD) in Bangla mode.
 */

export const en = {
  nav: {
    overview: "Overview",
    customers: "Customers",
    sales: "Sales",
    stock: "Stock",
    reports: "Reports",
    menu: "Menu",
    home: "GasHisab Home",
    mainAria: "Main navigation",
    dashAria: "Dashboard navigation",
    expand: "Expand sidebar",
    collapse: "Collapse sidebar",
    footerLine1: "Refill · Stock · Due",
    footerLine2: "সব হিসাব, এক জায়গায়।",
  },
  topbar: {
    dashboard: "Dashboard",
    openSidebar: "Open sidebar",
    closeSidebar: "Close sidebar",
    notifications: "Notifications",
    toLight: "Switch to light theme",
    toDark: "Switch to dark theme",
    userMenu: "User menu",
    userFallback: "User",
    avatarAlt: "User avatar",
    backToWebsite: "Back to website",
    signOut: "Sign out",
  },
  overview: {
    heading: "Today at the godown",
    sub: "Live figures from your own entries — sales, refills, stock and dues.",
    refresh: "Refresh",
    loadingAria: "Loading dashboard",
    kpi: {
      salesTitle: "Today's sales (new cylinders)",
      salesSub: (count: string, paid: string, due: string) =>
        `${count} sales · ${paid} collected · ${due} due`,
      refillTitle: "Today's refills received",
      refillSub: (receipts: string, charge: string, dispatched: string) =>
        `${receipts} plant receipts · charge ${charge} · ${dispatched} empties dispatched`,
      customerDueTitle: "Customer due outstanding",
      customerDueSub: (customers: string, sales: string) =>
        `${customers} customers with due across ${sales} sales`,
      monthNetTitle: "This month's net",
      monthNetSub: (income: string, outflow: string) => `${income} in · ${outflow} out`,
    },
    stock: {
      title: "Godown stock right now",
      full: "Full",
      empty: "Empty",
      damaged: "Damaged",
      rejected: "Rejected",
      newTitle: "New cylinders",
      newSub: "Separate stock — never mixed with refill",
      open: "Open stock",
    },
    money: {
      title: "Due & this month",
      customersOweYou: "Customers owe you",
      customerDueRow: "Customer due outstanding",
      customersSalesLine: (customers: string, sales: string) =>
        `${customers} customers · ${sales} sales with due`,
      supplierHeading: "Supplier — kept in two separate streams",
      purchaseDue: "Purchase due",
      refillCredit: "Refill plant credit",
      supplierNote: "Purchase due and refill credit are never merged into one number.",
      thisMonth: "This month",
      moneyIn: "Money in (customer payments)",
      moneyOut: "Money out (supplier payments)",
      net: "Net this month",
      expenseTitle: "Expenses are not included yet.",
      expenseBody:
        "The expense module is not part of the connected backend, so no expense total is shown instead of an invented one.",
    },
    unavailable: {
      heading: "Your business data will appear here",
      body: "This dashboard reads live figures — today's sales, refills, stock and dues — from your GasHisab backend. It is not connected yet, so there is nothing honest to show. Once the backend is connected, this page fills itself from your real entries.",
      chipsAria: "What this page will show",
      chips: ["Today's sales", "Godown stock", "Customer & supplier dues"],
      retry: "Try connecting again",
    },
  },
  charts: {
    trendTitle: "Sales trend",
    trendSub: "New-cylinder sales per day — last 14 days",
    today: "Today",
    noSalesYet:
      "No sales recorded in the last 14 days yet — when you sell, each day's total will draw itself here.",
    trendAria: (total: string) => `Bar chart of daily sales for the last 14 days. Total ${total}.`,
    barAria: (date: string, amount: string, count: string) =>
      `${date}: ${amount} from ${count} sales`,
    splitTitle: "Collected vs due",
    splitSub: "Money in this month, against what customers still owe",
    collected: "Collected this month",
    due: "Customer due outstanding",
    collectedWord: "collected",
    splitEmpty: "No money movement recorded yet — collections and dues will appear here.",
  },
  toast: {
    refreshed: "Dashboard refreshed — figures are up to date.",
    refreshFailed: "Couldn't refresh the dashboard. Check your connection and try again.",
    signedOut: "Signed out. See you soon.",
  },
  moduleShell: {
    heading: "This module is being built",
    body: (title: string) =>
      `The screens for ${title.toLowerCase()} are the next step of GasHisab. When they land, this page will show your real records — until then we would rather show you nothing than invented numbers.`,
    back: "Back to dashboard",
  },
  modules: {
    customers: {
      title: "Customers",
      blurb: "Every customer, their sales and payments, and exactly what they owe you.",
      willInclude: ["Customer list & search", "Due per customer", "Sales & payment history"],
    },
    sales: {
      title: "Sales",
      blurb: "New-cylinder sales with your own prices, payments and dues — recorded as they happen.",
      willInclude: ["New sale entry", "Payments & partial dues", "Invoice history"],
    },
    stock: {
      title: "Stock",
      blurb: "Full, Empty, Damaged and Rejected cylinders — plus new-cylinder stock, kept separate.",
      willInclude: ["Stock by bucket", "Opening stock & adjustments", "Movement history"],
    },
    reports: {
      title: "Reports",
      blurb: "Daily, weekly and monthly reports for purchases, sales, refills, dues and stock.",
      willInclude: ["Date-range reports", "Customer & supplier due", "Month-end summary"],
    },
  },
}

export type DashboardDictionary = typeof en
export type DashboardModuleKey = keyof typeof en.modules

export const bn: DashboardDictionary = {
  nav: {
    overview: "ওভারভিউ",
    customers: "কাস্টমার",
    sales: "বিক্রি",
    stock: "স্টক",
    reports: "রিপোর্ট",
    menu: "মেনু",
    home: "GasHisab হোম",
    mainAria: "প্রধান নেভিগেশন",
    dashAria: "ড্যাশবোর্ড নেভিগেশন",
    expand: "সাইডবার খুলুন",
    collapse: "সাইডবার বন্ধ করুন",
    footerLine1: "রিফিল · স্টক · বাকি",
    footerLine2: "সব হিসাব, এক জায়গায়।",
  },
  topbar: {
    dashboard: "ড্যাশবোর্ড",
    openSidebar: "সাইডবার খুলুন",
    closeSidebar: "সাইডবার বন্ধ করুন",
    notifications: "নোটিফিকেশন",
    toLight: "লাইট থিমে যান",
    toDark: "ডার্ক থিমে যান",
    userMenu: "ব্যবহারকারীর মেনু",
    userFallback: "ব্যবহারকারী",
    avatarAlt: "ব্যবহারকারীর ছবি",
    backToWebsite: "ওয়েবসাইটে ফিরুন",
    signOut: "সাইন আউট",
  },
  overview: {
    heading: "আজ গোডাউনে",
    sub: "আপনার নিজের এন্ট্রি থেকে লাইভ হিসাব — বিক্রি, রিফিল, স্টক আর বাকি।",
    refresh: "রিফ্রেশ",
    loadingAria: "ড্যাশবোর্ড লোড হচ্ছে",
    kpi: {
      salesTitle: "আজকের বিক্রি (নতুন সিলিন্ডার)",
      salesSub: (count: string, paid: string, due: string) =>
        `${count}টি বিক্রি · ${paid} আদায় হয়েছে · ${due} বাকি`,
      refillTitle: "আজ পাওয়া রিফিল",
      refillSub: (receipts: string, charge: string, dispatched: string) =>
        `${receipts}টি প্ল্যান্ট রসিদ · চার্জ ${charge} · ${dispatched}টি খালি পাঠানো হয়েছে`,
      customerDueTitle: "কাস্টমারের বাকি পাওনা",
      customerDueSub: (customers: string, sales: string) =>
        `${customers} জন কাস্টমারের বাকি, মোট ${sales}টি বিক্রিতে`,
      monthNetTitle: "এই মাসের নিট",
      monthNetSub: (income: string, outflow: string) => `${income} এসেছে · ${outflow} গেছে`,
    },
    stock: {
      title: "এখন গোডাউনের স্টক",
      full: "ভরা",
      empty: "খালি",
      damaged: "নষ্ট",
      rejected: "রিজেক্ট",
      newTitle: "নতুন সিলিন্ডার",
      newSub: "আলাদা স্টক — রিফিলের সাথে কখনো মেশে না",
      open: "স্টক খুলুন",
    },
    money: {
      title: "বাকি ও এই মাস",
      customersOweYou: "কাস্টমারদের কাছে পাওনা",
      customerDueRow: "কাস্টমারের বাকি পাওনা",
      customersSalesLine: (customers: string, sales: string) =>
        `${customers} জন কাস্টমার · ${sales}টি বিক্রিতে বাকি`,
      supplierHeading: "সাপ্লায়ার — দুই আলাদা খাতে রাখা",
      purchaseDue: "কেনার বাকি",
      refillCredit: "রিফিল প্ল্যান্ট ক্রেডিট",
      supplierNote: "কেনার বাকি আর রিফিল ক্রেডিট কখনো এক সংখ্যায় মেশানো হয় না।",
      thisMonth: "এই মাস",
      moneyIn: "টাকা এসেছে (কাস্টমারের পেমেন্ট)",
      moneyOut: "টাকা গেছে (সাপ্লায়ারের পেমেন্ট)",
      net: "এই মাসের নিট",
      expenseTitle: "খরচ এখনো যোগ হয়নি।",
      expenseBody:
        "খরচের মডিউল সংযুক্ত ব্যাকএন্ডে নেই, তাই বানানো কোনো সংখ্যার বদলে খরচের মোট দেখানো হচ্ছে না।",
    },
    unavailable: {
      heading: "আপনার ব্যবসার হিসাব এখানে দেখা যাবে",
      body: "এই ড্যাশবোর্ড আপনার GasHisab ব্যাকএন্ড থেকে লাইভ হিসাব পড়ে — আজকের বিক্রি, রিফিল, স্টক আর বাকি। এখনো সংযোগ হয়নি, তাই দেখানোর মতো সত্যিকারের কিছু নেই। ব্যাকএন্ড সংযুক্ত হলেই এই পেজ আপনার আসল এন্ট্রি দিয়ে নিজে নিজে ভরে যাবে।",
      chipsAria: "এই পেজে যা যা দেখা যাবে",
      chips: ["আজকের বিক্রি", "গোডাউনের স্টক", "কাস্টমার ও সাপ্লায়ারের বাকি"],
      retry: "আবার সংযোগ চেষ্টা করুন",
    },
  },
  charts: {
    trendTitle: "বিক্রির ধারা",
    trendSub: "প্রতিদিনের নতুন সিলিন্ডার বিক্রি — গত ১৪ দিন",
    today: "আজ",
    noSalesYet:
      "গত ১৪ দিনে এখনো কোনো বিক্রি লেখা হয়নি — বিক্রি হলেই প্রতিদিনের মোট এখানে নিজে নিজে আঁকা হবে।",
    trendAria: (total: string) => `গত ১৪ দিনের প্রতিদিনের বিক্রির বার চার্ট। মোট ${total}।`,
    barAria: (date: string, amount: string, count: string) =>
      `${date}: ${count}টি বিক্রিতে ${amount}`,
    splitTitle: "আদায় বনাম বাকি",
    splitSub: "এই মাসে আসা টাকা, বনাম কাস্টমারদের এখনো বাকি",
    collected: "এই মাসে আদায়",
    due: "কাস্টমারের বাকি পাওনা",
    collectedWord: "আদায়",
    splitEmpty: "এখনো কোনো টাকার লেনদেন লেখা হয়নি — আদায় আর বাকি এখানে দেখা যাবে।",
  },
  toast: {
    refreshed: "ড্যাশবোর্ড রিফ্রেশ হয়েছে — হিসাব হালনাগাদ।",
    refreshFailed: "ড্যাশবোর্ড রিফ্রেশ করা যায়নি। সংযোগ দেখে আবার চেষ্টা করুন।",
    signedOut: "সাইন আউট হয়েছে। আবার দেখা হবে।",
  },
  moduleShell: {
    heading: "এই মডিউলটি তৈরি হচ্ছে",
    body: (title: string) =>
      `${title}-এর স্ক্রিনগুলো GasHisab-এর পরের ধাপ। এগুলো এলে এই পেজে আপনার আসল রেকর্ড দেখা যাবে — ততদিন বানানো সংখ্যা দেখানোর চেয়ে আমরা কিছু না দেখানোই ভালো মনে করি।`,
    back: "ড্যাশবোর্ডে ফিরুন",
  },
  modules: {
    customers: {
      title: "কাস্টমার",
      blurb: "প্রতিটি কাস্টমার, তাদের বিক্রি ও পেমেন্ট, আর তারা ঠিক কত বাকি রেখেছে।",
      willInclude: ["কাস্টমারের তালিকা ও খোঁজ", "কাস্টমার অনুযায়ী বাকি", "বিক্রি ও পেমেন্টের ইতিহাস"],
    },
    sales: {
      title: "বিক্রি",
      blurb: "নতুন সিলিন্ডারের বিক্রি — আপনার নিজের দামে, পেমেন্ট ও বাকিসহ — যেমন হয়, তেমনই লেখা থাকে।",
      willInclude: ["নতুন বিক্রির এন্ট্রি", "পেমেন্ট ও আংশিক বাকি", "ইনভয়েসের ইতিহাস"],
    },
    stock: {
      title: "স্টক",
      blurb: "ভরা, খালি, নষ্ট আর রিজেক্ট সিলিন্ডার — আর নতুন সিলিন্ডারের স্টক, আলাদা রাখা।",
      willInclude: ["বাকেট অনুযায়ী স্টক", "শুরুর স্টক ও সমন্বয়", "আনা-নেওয়ার ইতিহাস"],
    },
    reports: {
      title: "রিপোর্ট",
      blurb: "কেনা, বিক্রি, রিফিল, বাকি আর স্টকের দৈনিক, সাপ্তাহিক ও মাসিক রিপোর্ট।",
      willInclude: ["তারিখ অনুযায়ী রিপোর্ট", "কাস্টমার ও সাপ্লায়ারের বাকি", "মাস শেষের সারসংক্ষেপ"],
    },
  },
}
