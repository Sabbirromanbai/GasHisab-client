import { AdminDealerDetailPage } from "@/components/dashboard/admin-dealer-detail-page"

export const dynamic = 'force-dynamic'

export default async function AdminDealerDetailRoutePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <AdminDealerDetailPage businessId={id} />
}
