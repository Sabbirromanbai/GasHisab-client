import { StaffDetailPage } from "@/components/dashboard/staff-detail-page"

export const dynamic = 'force-dynamic'

export default async function StaffDetailRoutePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <StaffDetailPage userId={decodeURIComponent(id)} />
}
