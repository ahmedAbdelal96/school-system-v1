'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import Student360Shell from './student-360/Student360Shell';

interface StudentDetailsProps {
  basePath?: string;
}

export default function StudentDetails({ basePath = '' }: StudentDetailsProps) {
  const params = useParams();
  const id = params.id as string;

  return <Student360Shell studentId={id} />;
}
