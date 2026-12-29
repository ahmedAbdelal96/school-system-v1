'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useChildrenOverview } from '@/lib/api/hooks/use-parents';
import { ChildOverview } from '@/types/parents';

interface ParentContextType {
  selectedChildId: string | null;
  selectedChild: ChildOverview | null;
  children: ChildOverview[];
  isLoading: boolean;
  error: Error | null;
  selectChild: (childId: string) => void;
}

const ParentContext = createContext<ParentContextType | undefined>(undefined);

const SELECTED_CHILD_STORAGE_KEY = 'parent-dashboard:selected-child-id';

export function ParentProvider({ children }: { children: React.ReactNode }) {
  const { data: childrenOverview, isLoading, error } = useChildrenOverview();
  const childrenList: ChildOverview[] = useMemo(
    () =>
      childrenOverview && 'children' in childrenOverview
        ? (childrenOverview as any).children
        : Array.isArray(childrenOverview)
          ? childrenOverview
          : [],
    [childrenOverview],
  );
  const [selectedChildId, setSelectedChildId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(SELECTED_CHILD_STORAGE_KEY);
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (selectedChildId) {
      window.localStorage.setItem(SELECTED_CHILD_STORAGE_KEY, selectedChildId);
    } else {
      window.localStorage.removeItem(SELECTED_CHILD_STORAGE_KEY);
    }
  }, [selectedChildId]);

  useEffect(() => {
    if (isLoading || error) return;
    if (childrenList.length === 0) {
      if (selectedChildId !== null) {
        queueMicrotask(() => setSelectedChildId(null));
      }
      return;
    }

    const hasValidSelection =
      selectedChildId !== null && childrenList.some((child) => child.studentId === selectedChildId);

    if (!hasValidSelection) {
      const storedSelection =
        typeof window !== 'undefined'
          ? window.localStorage.getItem(SELECTED_CHILD_STORAGE_KEY)
          : null;
      const storedIsValid =
        storedSelection !== null &&
        childrenList.some((child) => child.studentId === storedSelection);
      const nextSelection = storedIsValid ? storedSelection : childrenList[0].studentId;

      if (nextSelection !== selectedChildId) {
        queueMicrotask(() => setSelectedChildId(nextSelection));
      }
    }
  }, [childrenList, selectedChildId, isLoading, error]);

  const selectedChild = childrenList.find((child) => child.studentId === selectedChildId) || null;

  return (
    <ParentContext.Provider
      value={{
        children: childrenList,
        selectedChildId,
        selectedChild,
        isLoading,
        error: error as Error | null,
        selectChild: setSelectedChildId,
      }}
    >
      {children}
    </ParentContext.Provider>
  );
}

export function useParentContext() {
  const context = useContext(ParentContext);
  if (context === undefined) {
    throw new Error('useParentContext must be used within a ParentProvider');
  }
  return context;
}
