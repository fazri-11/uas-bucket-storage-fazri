"use client";

import { Database, HardDrive, Plus, X } from "lucide-react";
import { formatBytes } from "@/lib/formatters";
import type { BucketWithStats } from "@/types/storage";

interface StorageSidebarProps {
  buckets: BucketWithStats[];
  activeBucketId: string | null;
  totalBytes: number;
  loading: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectBucket: (bucketId: string) => void;
  onOpenCreateBucket: () => void;
}

export function StorageSidebar({
  buckets,
  activeBucketId,
  totalBytes,
  loading,
  mobileOpen,
  onCloseMobile,
  onSelectBucket,
  onOpenCreateBucket,
}: StorageSidebarProps) {
  const sidebarBody = (
    <aside className="flex h-full w-72 shrink-0 flex-col border-r border-slate-200 bg-white">
      {/* Header Sidebar */}
      <div className="px-5 pt-5 pb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E6F4F0] text-[#137356]">
              <HardDrive className="h-4.5 w-4.5" />
            </div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900">
              Bucket Storage
            </h1>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
            aria-label="Tutup sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenCreateBucket}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-[#137356] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#0f5c45] focus:outline-none focus:ring-2 focus:ring-[#137356]/30"
        >
          <Plus className="h-4 w-4" />
          <span>Buat bucket</span>
        </button>
      </div>

      {/* Daftar Bucket */}
      <div className="flex-1 overflow-y-auto px-3 py-2">
        <div className="mb-2 px-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
          Daftar Bucket
        </div>

        {loading && buckets.length === 0 ? (
          <div className="space-y-2 px-2">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-10 animate-pulse rounded-lg bg-slate-100"
              />
            ))}
          </div>
        ) : buckets.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 px-3 py-5 text-center text-xs text-slate-500">
            Belum ada bucket. Klik &ldquo;Buat bucket&rdquo; untuk memulai.
          </div>
        ) : (
          <nav className="space-y-1" aria-label="Daftar bucket">
            {buckets.map((bucket) => {
              const isActive = bucket.id === activeBucketId;
              return (
                <button
                  key={bucket.id}
                  type="button"
                  onClick={() => {
                    onSelectBucket(bucket.id);
                    onCloseMobile();
                  }}
                  title={`${bucket.name} (${bucket.file_count} file, ${bucket.folder_count} folder)`}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
                    isActive
                      ? "bg-[#E6F4F0] font-bold text-[#137356]"
                      : "font-medium text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Database
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? "text-[#137356]" : "text-slate-400"
                      }`}
                    />
                    <span className="truncate">{bucket.name}</span>
                  </span>
                  <span
                    className={`ml-2 shrink-0 rounded-full px-2 py-0.5 text-xs ${
                      isActive
                        ? "bg-white/80 font-bold text-[#137356]"
                        : "bg-slate-100 font-medium text-slate-500"
                    }`}
                  >
                    {bucket.item_count}
                  </span>
                </button>
              );
            })}
          </nav>
        )}
      </div>

      {/* Footer Ringkasan Kapasitas */}
      <div className="border-t border-slate-200 bg-slate-50/70 px-5 py-3.5">
        <p className="text-xs font-medium text-slate-600">
          Total terpakai:{" "}
          <span className="font-semibold text-slate-900">
            {formatBytes(totalBytes)}
          </span>{" "}
          di{" "}
          <span className="font-semibold text-slate-900">
            {buckets.length}
          </span>{" "}
          bucket
        </p>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <div className="hidden h-full lg:flex">{sidebarBody}</div>

      {/* Mobile drawer sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 flex h-full">{sidebarBody}</div>
        </div>
      )}
    </>
  );
}
