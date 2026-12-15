"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Download,
  Eye,
  Folder,
  FolderPlus,
  Loader2,
  Menu,
  Search,
  Trash2,
  Upload,
  UploadCloud,
  X,
} from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase";
import {
  ACCEPT_FILE_INPUT,
  formatBytes,
  formatUploadDate,
} from "@/lib/formatters";
import {
  createBucket,
  createFolder,
  deleteBucket,
  deleteFileRecord,
  deleteFolder,
  downloadFileFromStorage,
  fetchBucketFolders,
  fetchBucketsWithStats,
  fetchFolderContents,
  getFilePublicUrl,
  searchStorageItems,
  uploadFileToBucket,
} from "@/lib/storage-service";
import { StorageSidebar } from "@/components/StorageSidebar";
import { FileTypeIcon } from "@/components/FileTypeIcon";
import {
  ConfirmDeleteModal,
  CreateBucketModal,
  CreateFolderModal,
  FilePreviewModal,
} from "@/components/StorageModals";
import type {
  BucketWithStats,
  FileRecord,
  FolderRecord,
  SearchFileResult,
  SearchFolderResult,
  UploadProgressItem,
} from "@/types/storage";

type DeleteTarget =
  | { kind: "bucket"; bucket: BucketWithStats }
  | { kind: "folder"; folder: FolderRecord }
  | { kind: "file"; file: FileRecord };

interface ToastNotice {
  id: string;
  type: "success" | "error";
  message: string;
}

export function CloudStorageApp() {
  const [buckets, setBuckets] = useState<BucketWithStats[]>([]);
  const [totalBytes, setTotalBytes] = useState(0);
  const [activeBucketId, setActiveBucketId] = useState<string | null>(null);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [allBucketFolders, setAllBucketFolders] = useState<FolderRecord[]>([]);
  const [folders, setFolders] = useState<FolderRecord[]>([]);
  const [files, setFiles] = useState<FileRecord[]>([]);

  const [loadingBuckets, setLoadingBuckets] = useState(
    () => isSupabaseConfigured
  );
  const [loadingContents, setLoadingContents] = useState(false);
  const [submittingModal, setSubmittingModal] = useState(false);

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [createBucketOpen, setCreateBucketOpen] = useState(false);
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [previewFile, setPreviewFile] = useState<FileRecord | null>(null);

  // Pencarian real-time
  const [searchQuery, setSearchQuery] = useState("");
  const [searchScope, setSearchScope] = useState<"all" | "active">("all");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<{
    folders: SearchFolderResult[];
    files: SearchFileResult[];
  }>({ folders: [], files: [] });

  // Drag-and-drop & upload state
  const [isDragging, setIsDragging] = useState(false);
  const dragCounterRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploads, setUploads] = useState<UploadProgressItem[]>([]);

  const [toasts, setToasts] = useState<ToastNotice[]>([]);
  const [appError, setAppError] = useState<string | null>(null);

  const pushToast = useCallback(
    (type: "success" | "error", message: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, type, message }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4500);
    },
    []
  );

  const activeBucket = useMemo(
    () => buckets.find((b) => b.id === activeBucketId) ?? null,
    [buckets, activeBucketId]
  );

  // Bangun breadcrumb path dari root bucket hingga folder aktif
  const breadcrumbFolders = useMemo(() => {
    if (!currentFolderId) return [];
    const folderMap = new Map(allBucketFolders.map((f) => [f.id, f]));
    const chain: FolderRecord[] = [];
    let cursor: string | null = currentFolderId;
    const visited = new Set<string>();

    while (cursor && !visited.has(cursor)) {
      visited.add(cursor);
      const node = folderMap.get(cursor);
      if (!node) break;
      chain.unshift(node);
      cursor = node.parent_id;
    }

    return chain;
  }, [allBucketFolders, currentFolderId]);

  // Label path aktif untuk dropzone & modal, misal: "bucket-akademik" atau "bucket-akademik/Data_Mahasiswa"
  const activePathString = useMemo(() => {
    if (!activeBucket) return "";
    if (breadcrumbFolders.length === 0) return activeBucket.name;
    return [activeBucket.name, ...breadcrumbFolders.map((f) => f.name)].join(
      "/"
    );
  }, [activeBucket, breadcrumbFolders]);

  const loadBuckets = useCallback(
    async (preferredBucketId?: string | null) => {
      if (!isSupabaseConfigured) {
        setLoadingBuckets(false);
        return;
      }

      try {
        setAppError(null);
        const result = await fetchBucketsWithStats();
        setBuckets(result.buckets);
        setTotalBytes(result.totalBytes);

        setActiveBucketId((prevId) => {
          const candidateId =
            preferredBucketId !== undefined ? preferredBucketId : prevId;
          if (
            candidateId &&
            result.buckets.some((bucket) => bucket.id === candidateId)
          ) {
            return candidateId;
          }
          return result.buckets[0]?.id ?? null;
        });
      } catch (err) {
        setAppError(
          err instanceof Error
            ? err.message
            : "Gagal terhubung ke Supabase Database."
        );
      } finally {
        setLoadingBuckets(false);
      }
    },
    []
  );

  const loadActiveDirectory = useCallback(
    async (bucketId: string, folderId: string | null) => {
      if (!isSupabaseConfigured) return;

      setLoadingContents(true);
      try {
        const [contents, bucketFolders] = await Promise.all([
          fetchFolderContents(bucketId, folderId),
          fetchBucketFolders(bucketId),
        ]);
        setFolders(contents.folders);
        setFiles(contents.files);
        setAllBucketFolders(bucketFolders);
      } catch (err) {
        pushToast(
          "error",
          err instanceof Error ? err.message : "Gagal memuat isi folder."
        );
      } finally {
        setLoadingContents(false);
      }
    },
    [pushToast]
  );

  // Muat daftar bucket saat pertama kali dibuka
  useEffect(() => {
    if (!isSupabaseConfigured) return;

    let cancelled = false;
    fetchBucketsWithStats()
      .then((result) => {
        if (cancelled) return;
        setAppError(null);
        setBuckets(result.buckets);
        setTotalBytes(result.totalBytes);
        setActiveBucketId((prevId) => {
          if (prevId && result.buckets.some((bucket) => bucket.id === prevId)) {
            return prevId;
          }
          return result.buckets[0]?.id ?? null;
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setAppError(
          err instanceof Error
            ? err.message
            : "Gagal terhubung ke Supabase Database."
        );
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingBuckets(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Muat isi folder saat bucket aktif atau folder aktif berubah
  useEffect(() => {
    if (!activeBucketId || !isSupabaseConfigured) {
      return;
    }

    let cancelled = false;
    Promise.resolve()
      .then(() => {
        if (!cancelled) setLoadingContents(true);
        return Promise.all([
          fetchFolderContents(activeBucketId, currentFolderId),
          fetchBucketFolders(activeBucketId),
        ]);
      })
      .then(([contents, bucketFolders]) => {
        if (cancelled) return;
        setFolders(contents.folders);
        setFiles(contents.files);
        setAllBucketFolders(bucketFolders);
      })
      .catch((err) => {
        if (cancelled) return;
        pushToast(
          "error",
          err instanceof Error ? err.message : "Gagal memuat isi folder."
        );
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingContents(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeBucketId, currentFolderId, pushToast]);

  // Pencarian real-time (dalam bucket aktif & lintas bucket)
  const runSearch = useCallback(
    async (query: string) => {
      const trimmed = query.trim();
      if (!trimmed || !isSupabaseConfigured) {
        setSearchResults({ folders: [], files: [] });
        setSearching(false);
        return;
      }

      setSearching(true);
      try {
        const results = await searchStorageItems(trimmed, buckets);
        setSearchResults(results);
      } catch (err) {
        pushToast(
          "error",
          err instanceof Error ? err.message : "Gagal mencari data."
        );
      } finally {
        setSearching(false);
      }
    },
    [buckets, pushToast]
  );

  const handleSearchInputChange = (value: string) => {
    setSearchQuery(value);
    if (!value.trim()) {
      setSearchResults({ folders: [], files: [] });
      setSearching(false);
    }
  };

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      return;
    }

    const timer = setTimeout(() => {
      runSearch(trimmed);
    }, 220);

    return () => clearTimeout(timer);
  }, [searchQuery, runSearch]);

  const filteredSearchFolders = useMemo(() => {
    if (searchScope === "active" && activeBucketId) {
      return searchResults.folders.filter((f) => f.bucket_id === activeBucketId);
    }
    return searchResults.folders;
  }, [searchResults.folders, searchScope, activeBucketId]);

  const filteredSearchFiles = useMemo(() => {
    if (searchScope === "active" && activeBucketId) {
      return searchResults.files.filter((f) => f.bucket_id === activeBucketId);
    }
    return searchResults.files;
  }, [searchResults.files, searchScope, activeBucketId]);

  const handleSelectBucket = (bucketId: string) => {
    setActiveBucketId(bucketId);
    setCurrentFolderId(null);
    setSearchQuery("");
  };

  const handleCreateBucket = async (name: string) => {
    setSubmittingModal(true);
    try {
      const created = await createBucket(name);
      setCreateBucketOpen(false);
      setCurrentFolderId(null);
      await loadBuckets(created.id);
      pushToast("success", `Bucket "${created.name}" berhasil dibuat.`);
    } finally {
      setSubmittingModal(false);
    }
  };

  const handleCreateFolder = async (name: string) => {
    if (!activeBucketId) return;
    setSubmittingModal(true);
    try {
      const created = await createFolder(activeBucketId, currentFolderId, name);
      setCreateFolderOpen(false);
      await Promise.all([
        loadActiveDirectory(activeBucketId, currentFolderId),
        loadBuckets(activeBucketId),
      ]);
      pushToast("success", `Folder "${created.name}" berhasil dibuat.`);
    } finally {
      setSubmittingModal(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSubmittingModal(true);

    try {
      if (deleteTarget.kind === "bucket") {
        const targetName = deleteTarget.bucket.name;
        await deleteBucket(deleteTarget.bucket.id);
        setDeleteTarget(null);
        setCurrentFolderId(null);
        setFolders([]);
        setFiles([]);
        setAllBucketFolders([]);
        await loadBuckets(null);
        pushToast("success", `Bucket "${targetName}" berhasil dihapus.`);
      } else if (deleteTarget.kind === "folder") {
        const targetFolder = deleteTarget.folder;
        await deleteFolder(targetFolder.bucket_id, targetFolder.id);
        setDeleteTarget(null);
        if (currentFolderId === targetFolder.id) {
          setCurrentFolderId(targetFolder.parent_id);
        }
        if (activeBucketId) {
          await Promise.all([
            loadActiveDirectory(activeBucketId, currentFolderId),
            loadBuckets(activeBucketId),
          ]);
        }
        if (searchQuery.trim()) {
          await runSearch(searchQuery);
        }
        pushToast("success", `Folder "${targetFolder.name}" berhasil dihapus.`);
      } else if (deleteTarget.kind === "file") {
        const targetFile = deleteTarget.file;
        await deleteFileRecord(targetFile);
        setDeleteTarget(null);
        if (previewFile?.id === targetFile.id) {
          setPreviewFile(null);
        }
        if (activeBucketId) {
          await Promise.all([
            loadActiveDirectory(activeBucketId, currentFolderId),
            loadBuckets(activeBucketId),
          ]);
        }
        if (searchQuery.trim()) {
          await runSearch(searchQuery);
        }
        pushToast("success", `File "${targetFile.name}" berhasil dihapus.`);
      }
    } catch (err) {
      pushToast(
        "error",
        err instanceof Error ? err.message : "Gagal menghapus item."
      );
    } finally {
      setSubmittingModal(false);
    }
  };

  const handleUploadFiles = useCallback(
    async (fileList: FileList | File[]) => {
      if (!activeBucketId) {
        pushToast("error", "Pilih atau buat bucket terlebih dahulu.");
        return;
      }

      const incoming = Array.from(fileList);
      if (incoming.length === 0) return;

      const batchItems: UploadProgressItem[] = incoming.map((file, idx) => ({
        id: `${Date.now()}-${idx}-${file.name}`,
        fileName: file.name,
        size: file.size,
        status: "uploading",
      }));

      setUploads((prev) => [...batchItems, ...prev].slice(0, 8));

      let successCount = 0;

      for (let i = 0; i < incoming.length; i += 1) {
        const file = incoming[i];
        const progressId = batchItems[i].id;

        try {
          await uploadFileToBucket(activeBucketId, currentFolderId, file);
          successCount += 1;
          setUploads((prev) =>
            prev.map((item) =>
              item.id === progressId ? { ...item, status: "success" } : item
            )
          );
        } catch (err) {
          const message =
            err instanceof Error ? err.message : "Gagal mengunggah file.";
          setUploads((prev) =>
            prev.map((item) =>
              item.id === progressId
                ? { ...item, status: "error", error: message }
                : item
            )
          );
          pushToast("error", message);
        }
      }

      if (successCount > 0) {
        await Promise.all([
          loadActiveDirectory(activeBucketId, currentFolderId),
          loadBuckets(activeBucketId),
        ]);
        if (searchQuery.trim()) {
          await runSearch(searchQuery);
        }
        pushToast(
          "success",
          `${successCount} file berhasil diunggah ke Supabase Storage.`
        );
      }
    },
    [
      activeBucketId,
      currentFolderId,
      loadActiveDirectory,
      loadBuckets,
      pushToast,
      runSearch,
      searchQuery,
    ]
  );

  const handleDropzoneDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current += 1;
    setIsDragging(true);
  };

  const handleDropzoneDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
    if (dragCounterRef.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDropzoneDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDropzoneDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current = 0;
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleUploadFiles(e.dataTransfer.files);
    }
  };

  const handleDownloadFile = async (file: FileRecord) => {
    try {
      await downloadFileFromStorage(file);
    } catch (err) {
      pushToast(
        "error",
        err instanceof Error ? err.message : "Gagal mengunduh file."
      );
    }
  };

  const handleOpenSearchFolder = (folder: SearchFolderResult) => {
    setActiveBucketId(folder.bucket_id);
    setCurrentFolderId(folder.id);
    setSearchQuery("");
  };

  const previewUrl = useMemo(() => {
    if (!previewFile) return null;
    try {
      return getFilePublicUrl(previewFile.storage_path);
    } catch {
      return null;
    }
  }, [previewFile]);

  const isSearchMode = searchQuery.trim().length > 0;
  const isDirectoryEmpty =
    !loadingContents && folders.length === 0 && files.length === 0;

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F8FAFC] text-slate-900">
      {/* Input file tersembunyi untuk tombol "Unggah file" dan klik Dropzone */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={ACCEPT_FILE_INPUT}
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleUploadFiles(e.target.files);
            e.target.value = "";
          }
        }}
      />

      {/* SIDEBAR KIRI */}
      <StorageSidebar
        buckets={buckets}
        activeBucketId={activeBucketId}
        totalBytes={totalBytes}
        loading={loadingBuckets}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onSelectBucket={handleSelectBucket}
        onOpenCreateBucket={() => setCreateBucketOpen(true)}
      />

      {/* AREA KONTEN UTAMA (KANAN) */}
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[#F8FAFC]">
        {/* Header Atas */}
        <header className="border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Kiri: Tombol Menu Mobile + Breadcrumb Navigasi Path */}
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
                aria-label="Buka daftar bucket"
              >
                <Menu className="h-4 w-4" />
              </button>

              <nav
                aria-label="Breadcrumb path"
                className="flex min-w-0 flex-wrap items-center gap-1 text-sm"
              >
                {activeBucket ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentFolderId(null);
                        setSearchQuery("");
                      }}
                      className={`truncate rounded-md px-2 py-1 transition-colors ${
                        breadcrumbFolders.length === 0 && !isSearchMode
                          ? "font-bold text-slate-900"
                          : "font-medium text-slate-600 hover:bg-slate-100 hover:text-[#137356]"
                      }`}
                    >
                      {activeBucket.name}
                    </button>

                    {breadcrumbFolders.map((folder, index) => {
                      const isLast = index === breadcrumbFolders.length - 1;
                      return (
                        <div
                          key={folder.id}
                          className="flex min-w-0 items-center gap-1"
                        >
                          <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                          <button
                            type="button"
                            onClick={() => {
                              setCurrentFolderId(folder.id);
                              setSearchQuery("");
                            }}
                            className={`max-w-[180px] truncate rounded-md px-2 py-1 transition-colors ${
                              isLast && !isSearchMode
                                ? "font-bold text-slate-900"
                                : "font-medium text-slate-600 hover:bg-slate-100 hover:text-[#137356]"
                            }`}
                          >
                            {folder.name}
                          </button>
                        </div>
                      );
                    })}
                  </>
                ) : (
                  <span className="px-2 py-1 font-semibold text-slate-500">
                    Tidak ada bucket aktif
                  </span>
                )}
              </nav>
            </div>

            {/* Kanan: Pencarian, Folder baru, Unggah file, Hapus bucket */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-56">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => handleSearchInputChange(e.target.value)}
                  placeholder="Cari nama..."
                  disabled={!isSupabaseConfigured}
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-8 pl-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#137356] focus:ring-2 focus:ring-[#137356]/20 focus:outline-none disabled:bg-slate-100"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => handleSearchInputChange("")}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600"
                    aria-label="Hapus pencarian"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                disabled={!activeBucket || !isSupabaseConfigured}
                onClick={() => setCreateFolderOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <FolderPlus className="h-4 w-4 text-slate-500" />
                <span>Folder baru</span>
              </button>

              <button
                type="button"
                disabled={!activeBucket || !isSupabaseConfigured}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#137356] px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#0f5c45] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Upload className="h-4 w-4" />
                <span>Unggah file</span>
              </button>

              <button
                type="button"
                disabled={!activeBucket || !isSupabaseConfigured}
                onClick={() => {
                  if (activeBucket) {
                    setDeleteTarget({ kind: "bucket", bucket: activeBucket });
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-red-600 transition-colors hover:border-red-200 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" />
                <span>Hapus bucket</span>
              </button>
            </div>
          </div>
        </header>

        {/* Body Konten */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto max-w-6xl space-y-5">
            {/* Banner Konfigurasi Supabase jika env belum diisi */}
            {!isSupabaseConfigured && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 text-amber-950">
                <div className="flex items-start gap-3">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                  <div className="space-y-2 text-sm">
                    <h2 className="font-bold">
                      Konfigurasi Supabase Diperlukan
                    </h2>
                    <p>
                      Isi environment variables{" "}
                      <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">
                        NEXT_PUBLIC_SUPABASE_URL
                      </code>{" "}
                      dan{" "}
                      <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">
                        NEXT_PUBLIC_SUPABASE_ANON_KEY
                      </code>{" "}
                      di file{" "}
                      <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">
                        .env.local
                      </code>{" "}
                      lalu jalankan script{" "}
                      <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">
                        supabase/schema.sql
                      </code>{" "}
                      pada Supabase SQL Editor.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Error koneksi Supabase */}
            {appError && (
              <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                <div className="flex items-center gap-2.5">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{appError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => loadBuckets()}
                  className="rounded-md bg-white px-3 py-1 text-xs font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-100"
                >
                  Coba lagi
                </button>
              </div>
            )}

            {/* Area Dropzone */}
            {activeBucket && !isSearchMode && (
              <div
                role="button"
                tabIndex={0}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDragEnter={handleDropzoneDragEnter}
                onDragLeave={handleDropzoneDragLeave}
                onDragOver={handleDropzoneDragOver}
                onDrop={handleDropzoneDrop}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-7 text-center transition-all ${
                  isDragging
                    ? "border-[#137356] bg-[#E6F4F0]/70"
                    : "border-slate-300 bg-white/80 hover:border-[#137356]/70 hover:bg-[#E6F4F0]/25"
                }`}
              >
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
                    isDragging
                      ? "bg-[#137356] text-white"
                      : "bg-[#E6F4F0] text-[#137356]"
                  }`}
                >
                  <UploadCloud className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-medium text-slate-700">
                  Seret file ke sini untuk mengunggah ke{" "}
                  <span className="font-semibold text-[#137356]">
                    {activePathString}/
                  </span>
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Atau klik area ini untuk memilih file &middot; Format yang
                  diterima: PDF, DOCX, XLSX, JPG/JPEG
                </p>
              </div>
            )}

            {/* Status Antrean Unggah Terbaru */}
            {uploads.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    Aktivitas Unggahan
                  </span>
                  <button
                    type="button"
                    onClick={() => setUploads([])}
                    className="text-xs font-medium text-slate-400 hover:text-slate-600"
                  >
                    Bersihkan
                  </button>
                </div>
                <div className="space-y-1.5">
                  {uploads.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        {item.status === "uploading" ? (
                          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#137356]" />
                        ) : item.status === "success" ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#137356]" />
                        ) : (
                          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-600" />
                        )}
                        <span className="truncate font-medium text-slate-800">
                          {item.fileName}
                        </span>
                        <span className="shrink-0 text-slate-400">
                          ({formatBytes(item.size)})
                        </span>
                      </div>
                      <span
                        className={`ml-3 shrink-0 font-medium ${
                          item.status === "uploading"
                            ? "text-[#137356]"
                            : item.status === "success"
                            ? "text-emerald-700"
                            : "text-red-600"
                        }`}
                      >
                        {item.status === "uploading"
                          ? "Mengunggah..."
                          : item.status === "success"
                          ? "Tersimpan"
                          : "Gagal"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* MODE PENCARIAN REAL-TIME */}
            {isSearchMode ? (
              <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Hasil Pencarian untuk &ldquo;{searchQuery.trim()}&rdquo;
                    </h2>
                    <p className="text-xs text-slate-500">
                      {searching
                        ? "Mencari folder dan file..."
                        : `Ditemukan ${filteredSearchFolders.length} folder dan ${filteredSearchFiles.length} file`}
                    </p>
                  </div>

                  {/* Filter Scope: Lintas Bucket vs Bucket Aktif */}
                  <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setSearchScope("all")}
                      className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
                        searchScope === "all"
                          ? "bg-white text-[#137356] shadow-2xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Semua Bucket ({searchResults.folders.length + searchResults.files.length})
                    </button>
                    {activeBucket && (
                      <button
                        type="button"
                        onClick={() => setSearchScope("active")}
                        className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
                          searchScope === "active"
                            ? "bg-white text-[#137356] shadow-2xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        Bucket Aktif (
                        {searchResults.folders.filter(
                          (f) => f.bucket_id === activeBucket.id
                        ).length +
                          searchResults.files.filter(
                            (f) => f.bucket_id === activeBucket.id
                          ).length}
                        )
                      </button>
                    )}
                  </div>
                </div>

                {searching ? (
                  <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin text-[#137356]" />
                    <span>Mencari di seluruh penyimpanan...</span>
                  </div>
                ) : filteredSearchFolders.length === 0 &&
                  filteredSearchFiles.length === 0 ? (
                  <div className="px-6 py-12 text-center text-sm text-slate-500">
                    Tidak ada folder atau file yang cocok dengan kata kunci
                    &ldquo;{searchQuery.trim()}&rdquo;.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {filteredSearchFolders.map((folder) => (
                      <div
                        key={`search-folder-${folder.id}`}
                        className="flex items-center justify-between gap-4 px-5 py-3 transition-colors hover:bg-slate-50"
                      >
                        <button
                          type="button"
                          onClick={() => handleOpenSearchFolder(folder)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E6F4F0] text-[#137356]">
                            <Folder className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900 hover:text-[#137356]">
                              {folder.name}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              Folder &middot; Lokasi: {folder.folder_path}
                            </p>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenSearchFolder(folder)}
                          className="shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Buka Folder
                        </button>
                      </div>
                    ))}

                    {filteredSearchFiles.map((file) => (
                      <div
                        key={`search-file-${file.id}`}
                        className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-slate-50"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <FileTypeIcon extension={file.extension} />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {file.name}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              {file.extension.toUpperCase()} &middot;{" "}
                              {formatBytes(file.size)} &middot; Lokasi:{" "}
                              {file.folder_path}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewFile(file)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                            title="Preview file"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Preview</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadFile(file)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#137356] hover:bg-[#E6F4F0]"
                            title="Unduh file"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Unduh</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({ kind: "file", file })
                            }
                            className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-1.5 text-red-600 hover:border-red-200 hover:bg-red-50"
                            title="Hapus file"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            ) : !activeBucket ? (
              /* Belum ada bucket sama sekali */
              <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center shadow-2xs">
                <p className="text-sm font-medium text-slate-600">
                  Belum ada bucket tersedia. Klik tombol{" "}
                  <span className="font-semibold text-[#137356]">
                    Buat bucket
                  </span>{" "}
                  di sidebar kiri untuk membuat bucket pertama Anda.
                </p>
              </div>
            ) : loadingContents ? (
              /* Loading skeleton daftar folder & file */
              <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-5">
                {[1, 2, 3].map((row) => (
                  <div
                    key={row}
                    className="h-12 animate-pulse rounded-lg bg-slate-100"
                  />
                ))}
              </div>
            ) : isDirectoryEmpty ? (
              /* Kondisi Folder Kosong sesuai spesifikasi */
              <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center shadow-2xs">
                <p className="text-sm font-medium text-slate-500">
                  Folder ini kosong. Unggah file atau buat folder baru.
                </p>
              </div>
            ) : (
              /* DAFTAR FOLDER & FILE */
              <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
                {/* Header Kolom */}
                <div className="hidden grid-cols-12 items-center border-b border-slate-200 bg-slate-50/80 px-5 py-2.5 text-xs font-semibold tracking-wide text-slate-500 uppercase md:grid">
                  <div className="col-span-6">Nama</div>
                  <div className="col-span-2">Ukuran</div>
                  <div className="col-span-2">Tanggal Unggah</div>
                  <div className="col-span-2 text-right">Aksi</div>
                </div>

                <div className="divide-y divide-slate-100">
                  {/* Daftar Folder */}
                  {folders.map((folder) => (
                    <div
                      key={folder.id}
                      className="group grid grid-cols-1 items-center gap-2 px-5 py-3 transition-colors hover:bg-slate-50 md:grid-cols-12"
                    >
                      <button
                        type="button"
                        onClick={() => setCurrentFolderId(folder.id)}
                        className="flex min-w-0 items-center gap-3 text-left md:col-span-6"
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E6F4F0] text-[#137356]">
                          <Folder className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-slate-800 group-hover:text-[#137356]">
                            {folder.name}
                          </span>
                          <span className="text-xs text-slate-400 md:hidden">
                            Folder &middot; {formatUploadDate(folder.created_at)}
                          </span>
                        </div>
                      </button>

                      <div className="hidden text-xs text-slate-400 md:col-span-2 md:block">
                        &mdash;
                      </div>

                      <div className="hidden text-xs text-slate-500 md:col-span-2 md:block">
                        {formatUploadDate(folder.created_at)}
                      </div>

                      <div className="flex items-center justify-end gap-1.5 md:col-span-2">
                        <button
                          type="button"
                          onClick={() => setCurrentFolderId(folder.id)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Buka
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({ kind: "folder", folder })
                          }
                          className="rounded-lg border border-slate-200 bg-white p-1.5 text-red-600 hover:border-red-200 hover:bg-red-50"
                          title={`Hapus folder ${folder.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}

                  {/* Daftar File */}
                  {files.map((file) => (
                    <div
                      key={file.id}
                      className="grid grid-cols-1 items-center gap-3 px-5 py-3 transition-colors hover:bg-slate-50 md:grid-cols-12"
                    >
                      <div className="flex min-w-0 items-center gap-3 md:col-span-6">
                        <FileTypeIcon extension={file.extension} />
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => setPreviewFile(file)}
                            className="block max-w-full truncate text-left text-sm font-medium text-slate-900 hover:text-[#137356]"
                          >
                            {file.name}
                          </button>
                          <p className="text-xs text-slate-500 md:hidden">
                            {file.extension.toUpperCase()} &middot;{" "}
                            {formatBytes(file.size)} &middot;{" "}
                            {formatUploadDate(file.created_at)}
                          </p>
                        </div>
                      </div>

                      <div className="hidden text-xs font-medium text-slate-600 md:col-span-2 md:block">
                        {formatBytes(file.size)}
                      </div>

                      <div className="hidden text-xs text-slate-500 md:col-span-2 md:block">
                        {formatUploadDate(file.created_at)}
                      </div>

                      <div className="flex items-center justify-end gap-1.5 md:col-span-2">
                        <button
                          type="button"
                          onClick={() => setPreviewFile(file)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          title="Preview file"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span className="sm:hidden lg:inline">Preview</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadFile(file)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#137356] hover:bg-[#E6F4F0]"
                          title="Unduh file"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span className="sm:hidden lg:inline">Unduh</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({ kind: "file", file })
                          }
                          className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-1.5 text-red-600 hover:border-red-200 hover:bg-red-50"
                          title={`Hapus ${file.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      </main>

      {/* Modals */}
      <CreateBucketModal
        open={createBucketOpen}
        submitting={submittingModal}
        onClose={() => setCreateBucketOpen(false)}
        onSubmit={handleCreateBucket}
      />

      <CreateFolderModal
        open={createFolderOpen}
        currentPathLabel={activePathString}
        submitting={submittingModal}
        onClose={() => setCreateFolderOpen(false)}
        onSubmit={handleCreateFolder}
      />

      <ConfirmDeleteModal
        open={deleteTarget !== null}
        submitting={submittingModal}
        title={
          deleteTarget?.kind === "bucket"
            ? `Hapus Bucket "${deleteTarget.bucket.name}"?`
            : deleteTarget?.kind === "folder"
            ? `Hapus Folder "${deleteTarget.folder.name}"?`
            : deleteTarget?.kind === "file"
            ? `Hapus File "${deleteTarget.file.name}"?`
            : ""
        }
        description={
          deleteTarget?.kind === "bucket"
            ? `Tindakan ini akan menghapus permanen bucket "${deleteTarget.bucket.name}" beserta ${deleteTarget.bucket.folder_count} folder dan ${deleteTarget.bucket.file_count} file di Supabase Storage.`
            : deleteTarget?.kind === "folder"
            ? `Seluruh subfolder dan file di dalam "${deleteTarget.folder.name}" akan ikut terhapus secara permanen dari Supabase Storage.`
            : deleteTarget?.kind === "file"
            ? `File "${deleteTarget.file.name}" akan dihapus secara permanen dari Supabase Storage dan database.`
            : ""
        }
        confirmLabel={
          deleteTarget?.kind === "bucket"
            ? "Ya, hapus bucket"
            : deleteTarget?.kind === "folder"
            ? "Ya, hapus folder"
            : "Ya, hapus file"
        }
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      <FilePreviewModal
        file={previewFile}
        publicUrl={previewUrl}
        onClose={() => setPreviewFile(null)}
        onDownload={handleDownloadFile}
      />

      {/* Toast Notifications */}
      <div className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm shadow-lg ${
              toast.type === "success"
                ? "border-emerald-200 bg-white text-slate-800"
                : "border-red-200 bg-red-50 text-red-800"
            }`}
          >
            {toast.type === "success" ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#137356]" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            )}
            <p className="flex-1 text-xs leading-relaxed font-medium">
              {toast.message}
            </p>
            <button
              type="button"
              onClick={() =>
                setToasts((prev) => prev.filter((item) => item.id !== toast.id))
              }
              className="rounded p-0.5 text-slate-400 hover:text-slate-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
