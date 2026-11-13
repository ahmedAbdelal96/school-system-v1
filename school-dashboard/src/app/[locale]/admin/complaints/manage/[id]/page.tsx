'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import ManagementComplaintDetailsView from '@/features/complaints/components/ManagementComplaintDetailsView';

export default function ManagementComplaintDetailsPage() {
  const params = useParams();
  const id = Array.isArray(params.id) ? params.id[0] : params.id || '';

  return <ManagementComplaintDetailsView id={id} />;
}
