'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import PartnerWorkspace from '@/features/partner-management/components/PartnerWorkspace';

export default function PartnerWorkspacePage() {
  const params = useParams();
  const id = Array.isArray(params.id) ? params.id[0] : params.id || '';

  return <PartnerWorkspace id={id} />;
}
