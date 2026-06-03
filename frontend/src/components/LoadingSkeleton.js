import React from 'react';

const Skeleton = ({ className = '' }) => (
  <div className={`animate-pulse bg-[#2A2D3A]/50 rounded ${className}`} />
);

export const CardSkeleton = () => (
  <div className="card space-y-4">
    <Skeleton className="h-4 w-24" />
    <Skeleton className="h-8 w-32" />
    <Skeleton className="h-3 w-20" />
  </div>
);

export const TableSkeleton = ({ rows = 5 }) => (
  <div className="card space-y-3">
    <Skeleton className="h-10 w-full" />
    {Array.from({ length: rows }).map((_, i) => (
      <Skeleton key={i} className="h-12 w-full" />
    ))}
  </div>
);

export const ChartSkeleton = () => (
  <div className="card">
    <Skeleton className="h-4 w-40 mb-4" />
    <Skeleton className="h-64 w-full rounded-lg" />
  </div>
);
