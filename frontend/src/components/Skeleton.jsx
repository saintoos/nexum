import React from "react";

/**
 * Komponen Skeleton Shimmer dasar (tampilan flat modern dengan kilau berjalan)
 */
export function Skeleton({ className = "" }) {
  return (
    <div
      aria-hidden="true"
      className={`skeleton-shimmer rounded-lg ${className}`}
    />
  );
}

/**
 * Skeleton untuk kartu KPI / Metrik Dashboard
 */
export function SkeletonCard({ className = "" }) {
  return (
    <div
      className={`bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs space-y-3 ${className}`}
    >
      <div className="flex items-center justify-between">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-9 w-9 rounded-xl" />
      </div>
      <Skeleton className="h-7 w-24" />
      <Skeleton className="h-3 w-36" />
    </div>
  );
}

/**
 * Skeleton untuk tabel data (Riwayat Analisis, Daftar Users, Audit Log, Rekap Periode)
 */
export function SkeletonTable({ rows = 5, cols = 5 }) {
  return (
    <div className="w-full space-y-3 py-2">
      <div className="grid gap-3 pb-2 border-b border-slate-100" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {Array.from({ length: cols }).map((_, idx) => (
          <Skeleton key={idx} className="h-3 w-20" />
        ))}
      </div>
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, rIdx) => (
          <div
            key={rIdx}
            className="grid gap-3 items-center py-2 border-b border-slate-50 last:border-0"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: cols }).map((_, cIdx) => (
              <Skeleton
                key={cIdx}
                className={`h-4 ${cIdx === 0 ? "w-4/5" : "w-3/5"}`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Skeleton untuk grid kartu (Riwayat Lokasi, Insight AI)
 */
export function SkeletonListCards({ count = 4, cols = 2 }) {
  return (
    <div
      className={`grid grid-cols-1 ${
        cols === 2 ? "md:grid-cols-2" : "md:grid-cols-3"
      } gap-3.5`}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="p-4 rounded-xl border border-slate-200/80 bg-white space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <Skeleton className="h-3 w-52" />
          <Skeleton className="h-3 w-36" />
        </div>
      ))}
    </div>
  );
}

/**
 * Skeleton untuk gelembung chat AI saat memuat riwayat percakapan
 */
export function SkeletonChatList() {
  return (
    <div className="space-y-5 py-2">
      {/* User Bubble Skeleton */}
      <div className="flex flex-col items-end space-y-1.5">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-12 w-64 sm:w-80 rounded-2xl rounded-tr-sm" />
      </div>

      {/* AI Card Skeleton */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Skeleton className="h-6 w-6 rounded-full" />
          <Skeleton className="h-3.5 w-44" />
          <Skeleton className="h-4 w-16 rounded" />
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 space-y-4 shadow-xs">
          <Skeleton className="h-3 w-56" />
          <div className="space-y-2">
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-3.5 w-11/12" />
            <Skeleton className="h-3.5 w-4/5" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            <div className="p-3.5 rounded-xl border border-slate-100 space-y-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-full" />
            </div>
            <div className="p-3.5 rounded-xl border border-slate-100 space-y-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-full" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Skeleton untuk form Profil Usaha
 */
export function SkeletonProfileForm() {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="space-y-2">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
        ))}
      </div>
      <div className="space-y-2">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-24 w-full rounded-lg" />
      </div>
      <div className="flex justify-end">
        <Skeleton className="h-10 w-44 rounded-lg" />
      </div>
    </div>
  );
}
