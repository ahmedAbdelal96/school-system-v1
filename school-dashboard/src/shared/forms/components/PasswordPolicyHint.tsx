'use client';

import React from 'react';

interface PasswordPolicyHintProps {
  minLengthText: string;
  complexityText: string;
  className?: string;
}

export default function PasswordPolicyHint({
  minLengthText,
  complexityText,
  className = '',
}: PasswordPolicyHintProps) {
  return (
    <ul className={`mt-2 list-inside list-disc space-y-1 text-xs text-text-muted ${className}`}>
      <li>{minLengthText}</li>
      <li>{complexityText}</li>
    </ul>
  );
}

