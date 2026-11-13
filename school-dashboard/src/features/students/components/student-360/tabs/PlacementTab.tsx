'use client';

import React from 'react';
import StudentPlacementPanel from '../../placement/StudentPlacementPanel';

interface PlacementTabProps {
  studentId: string;
}

export function PlacementTab({
  studentId,
}: PlacementTabProps) {
  return (
    <div className="space-y-6">
      <StudentPlacementPanel
        studentId={studentId}
      />
    </div>
  );
}

export default PlacementTab;
