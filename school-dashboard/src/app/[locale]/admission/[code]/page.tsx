import PublicAdmissionPage from '@/features/admin-operations/components/PublicAdmissionPage';
export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <PublicAdmissionPage code={code} />;
}
