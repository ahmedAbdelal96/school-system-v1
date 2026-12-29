import { DriverRoutesView } from '@/features/transport/components/DriverRoutesView';

export default async function DriverRoutePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DriverRoutesView routeId={id} />;
}
