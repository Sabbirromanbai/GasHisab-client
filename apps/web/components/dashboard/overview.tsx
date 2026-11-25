"use client"

import * as React from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@workspace/ui/lib/utils"
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Package,
  AlertTriangle,
  ArrowRight,
  Users,
  CreditCard,
} from "lucide-react"

// Demo KPI data — replace with real API data later
interface KPIData {
  name: string
  value: string
  change: string
  changeType: "increase" | "decrease"
  icon: React.ComponentType<{ className?: string }>
  description: string
}

const kpiData: readonly KPIData[] = [
  {
    name: "Total Sales (MTD)",
    value: "৳ 12,45,678",
    change: "+12.5%",
    changeType: "increase" as const,
    icon: DollarSign,
    description: "vs last month",
  },
  {
    name: "Total Collection",
    value: "৳ 9,87,234",
    change: "+8.2%",
    changeType: "increase" as const,
    icon: CreditCard,
    description: "vs last month",
  },
  {
    name: "Total Due",
    value: "৳ 2,58,444",
    change: "-3.1%",
    changeType: "decrease" as const,
    icon: AlertTriangle,
    description: "vs last month",
  },
  {
    name: "Active Cylinders",
    value: "1,234",
    change: "+15",
    changeType: "increase" as const,
    icon: Package,
    description: "in inventory",
  },
] as const

// Demo recent transactions
const recentTransactions = [
  { id: "TXN-001", customer: "Rahman Gas House", type: "Sale", amount: "৳ 45,600", status: "Paid", time: "2 min ago" },
  { id: "TXN-002", customer: "Karim LPG Center", type: "Collection", amount: "৳ 32,400", status: "Completed", time: "15 min ago" },
  { id: "TXN-003", customer: "Ali Brothers", type: "Sale", amount: "৳ 28,900", status: "Partial", time: "1 hour ago" },
  { id: "TXN-004", customer: "Hasan Gas Supply", type: "Refill", amount: "৳ 1,25,000", status: "Pending", time: "3 hours ago" },
  { id: "TXN-005", customer: "City Gas Point", type: "Sale", amount: "৳ 56,700", status: "Paid", time: "5 hours ago" },
] as const

// Demo stock alerts
const stockAlerts = [
  { product: "12kg Cylinder (Bashundhara)", current: 12, threshold: 20, status: "Low Stock" as const },
  { product: "35kg Cylinder (Total)", current: 8, threshold: 15, status: "Critical" as const },
  { product: "12kg Cylinder (Omera)", current: 25, threshold: 20, status: "OK" as const },
  { product: "35kg Cylinder (Bashundhara)", current: 5, threshold: 10, status: "Critical" as const },
] as const

function KPICard({ name, value, change, changeType, icon: Icon, description }: typeof kpiData[0]) {
  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{name}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        <p className={cn("text-xs mt-1 flex items-center gap-1", changeType === "increase" ? "text-emerald-600" : "text-red-600")}>
          <span className="flex items-center">
            {changeType === "increase" ? (
              <TrendingUp className="h-3 w-3" aria-hidden="true" />
            ) : (
              <TrendingDown className="h-3 w-3" aria-hidden="true" />
            )}
          </span>
          {change} {description}
        </p>
      </CardContent>
    </Card>
  )
}

function RecentTransactionsTable() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          Recent Transactions
          <a href="/dashboard/sales" className="text-sm font-normal text-primary hover:underline flex items-center gap-1">
            View all
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </a>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full" role="table">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left p-4 font-medium text-muted-foreground text-sm">Transaction</th>
                <th className="text-left p-4 font-medium text-muted-foreground text-sm hidden md:table-cell">Customer</th>
                <th className="text-left p-4 font-medium text-muted-foreground text-sm hidden lg:table-cell">Type</th>
                <th className="text-right p-4 font-medium text-muted-foreground text-sm">Amount</th>
                <th className="text-left p-4 font-medium text-muted-foreground text-sm hidden sm:table-cell">Status</th>
                <th className="text-left p-4 font-medium text-muted-foreground text-sm">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {recentTransactions.map((txn) => (
                <tr key={txn.id} className="hover:bg-muted/50 transition-colors">
                  <td className="p-4 font-mono text-sm">{txn.id}</td>
                  <td className="p-4 text-sm hidden md:table-cell">{txn.customer}</td>
                  <td className="p-4 text-sm hidden lg:table-cell">
                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary">
                      {txn.type}
                    </span>
                  </td>
                  <td className="p-4 text-right font-medium text-sm">{txn.amount}</td>
                  <td className="p-4 text-sm hidden sm:table-cell">
                    <span className={cn(
                      "inline-flex items-center px-2 py-1 rounded-full text-xs font-medium",
                      txn.status === "Paid" || txn.status === "Completed" ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400" :
                      txn.status === "Partial" ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400" :
                      "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400"
                    )}>
                      {txn.status}
                    </span>
                  </td>
                  <td className="p-4 text-sm text-muted-foreground">{txn.time}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  )
}

function StockAlertsTable() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          Stock Alerts
          <a href="/dashboard/inventory" className="text-sm font-normal text-primary hover:underline flex items-center gap-1">
            View all
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </a>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full" role="table">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left p-4 font-medium text-muted-foreground text-sm">Product</th>
                <th className="text-center p-4 font-medium text-muted-foreground text-sm">Current Stock</th>
                <th className="text-center p-4 font-medium text-muted-foreground text-sm">Threshold</th>
                <th className="text-left p-4 font-medium text-muted-foreground text-sm">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {stockAlerts.map((alert) => (
                <tr key={alert.product} className="hover:bg-muted/50 transition-colors">
                  <td className="p-4 font-medium text-sm">{alert.product}</td>
                  <td className="p-4 text-center text-sm">{alert.current}</td>
                  <td className="p-4 text-center text-sm text-muted-foreground">{alert.threshold}</td>
                  <td className="p-4 text-sm">
                    <span className={cn(
                      "inline-flex items-center px-2 py-1 rounded-full text-xs font-medium",
                      alert.status === "Critical" ? "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400" :
                      alert.status === "Low Stock" ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400" :
                      "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400"
                    )}>
                      {alert.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  )
}

export function DashboardOverview() {
  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground mt-1">Welcome back. Here&apos;s what&apos;s happening with your business today.</p>
        </div>
        <div className="flex items-center gap-2">
          <button className="btn-secondary">Export Report</button>
          <button className="btn-primary">Refresh</button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {kpiData.map((kpi) => (
          <KPICard key={kpi.name} {...kpi} />
        ))}
      </div>

      {/* Main content grid */}
      <div className="grid gap-4 lg:grid-cols-7">
        {/* Recent Transactions - 4 cols */}
        <div className="lg:col-span-4">
          <RecentTransactionsTable />
        </div>

        {/* Stock Alerts - 3 cols */}
        <div className="lg:col-span-3">
          <StockAlertsTable />
        </div>
      </div>
    </div>
  )
}

// Button variants for demo - move to ui/button.tsx later if needed
function Button({ children, className, variant = "primary", ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" }) {
  const base = "inline-flex items-center justify-center rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50"
  const variants = {
    primary: "bg-primary text-primary-foreground hover:bg-primary/90",
    secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80 border border-border",
  }
  return <button className={cn(base, variants[variant], className)} {...props}>{children}</button>
}