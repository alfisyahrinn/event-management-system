import React from 'react';

const Bar: React.FC<{ className: string }> = ({ className }) => (
  <div className={`animate-pulse rounded-lg bg-slate-200/80 ${className}`} />
);

/** Placeholder shown in the content area while the next page is loading. */
export const PageSkeleton: React.FC = () => (
  <div className="space-y-6" role="status" aria-label="Memuat halaman">
    <div className="space-y-2">
      <Bar className="h-7 w-64" />
      <Bar className="h-4 w-96 max-w-full" />
    </div>
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <Bar className="h-4 w-32" />
          <Bar className="h-24 w-full" />
          <Bar className="h-4 w-2/3" />
        </div>
      ))}
    </div>
    <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
      {[0, 1, 2, 3, 4].map((i) => (
        <Bar key={i} className="h-9 w-full" />
      ))}
    </div>
    <span className="sr-only">Memuat…</span>
  </div>
);
