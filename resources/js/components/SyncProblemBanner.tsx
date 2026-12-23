import React from 'react';
import { usePimStore } from '../store/usePimStore.tsx';

/** Big screens must never go quietly dead: when the server refuses or cannot be reached, say so on the screen. */
export const SyncProblemBanner: React.FC = () => {
  const { state } = usePimStore();
  if (!state.syncError) return null;

  return (
    <div className="fixed left-1/2 top-3 z-[100] -translate-x-1/2 rounded-lg bg-red-600/95 px-4 py-2 text-center text-sm font-semibold text-white shadow-lg">
      {state.syncError}
    </div>
  );
};
