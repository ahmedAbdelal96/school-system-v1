import React, { createContext, useContext, useState } from 'react';
import { useMyChildren } from '@/lib/api/hooks/use-parents';
import { ChildOverview } from '@/types/parents';

interface ParentContextType {
  selectedChildId: string | null;
  selectedChild: ChildOverview | null;
  children: ChildOverview[];
  isLoading: boolean;
  selectChild: (childId: string) => void;
}

const ParentContext = createContext<ParentContextType | undefined>(undefined);

export function ParentProvider({ children }: { children: React.ReactNode }) {
  const { data: linkedChildren, isLoading } = useMyChildren();
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);

  const activeChildId = selectedChildId ?? linkedChildren?.children[0]?.studentId ?? null;

  const selectedChild =
    linkedChildren?.children.find((c) => c.studentId === activeChildId) || null;

  const value = {
    selectedChildId: activeChildId,
    selectedChild,
    children: linkedChildren?.children || [],
    isLoading,
    selectChild: setSelectedChildId,
  };

  return <ParentContext.Provider value={value}>{children}</ParentContext.Provider>;
}

export function useParentContext() {
  const context = useContext(ParentContext);
  if (context === undefined) {
    throw new Error('useParentContext must be used within a ParentProvider');
  }
  return context;
}
