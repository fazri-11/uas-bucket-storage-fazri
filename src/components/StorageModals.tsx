"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Download,
  ExternalLink,
  FolderPlus,
  HardDrive,
  X,
} from "lucide-react";
import {
  formatBytes,
  formatUploadDate,
  validateBucketName,
  validateFolderName,
} from "@/lib/formatters";
import { FileTypeIcon } from "@/components/FileTypeIcon";
import type { FileRecord } from "@/types/storage";

interface CreateBucketModalProps {
  open: boolean;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (name: string) => Promise<void>;
}

export function CreateBucketModal({
  open,
  submitting,
  onClose,
  onSubmit,
}: CreateBucketModalProps) {
  if (!open) return null;

  return (
    <CreateBucketModalForm
      submitting={submitting}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  );
}

function CreateBucketModalForm({
  submitting,
  onClose,
  onSubmit,
}: Omit<CreateBucketModalProps, "open">) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateBucketName(name);
    if (!validation.valid) {
      setError(validation.error ?? "Nama bucket tidak valid.");
      return;
    }

    setError(null);
    try {
      await onSubmit(validation.normalized);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Terjadi kesalahan saat membuat bucket."
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E6F4F0] text-[#137356]">
              <HardDrive className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Buat Bucket Baru
              </h2>
              <p className="text-xs text-slate-500">
                Contoh: bucket-akademik, arsip-skripsi, data-dosen
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="bucket-name-input"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Nama bucket
            </label>
            <input
              id="bucket-name-input"
              type="text"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="misal: bucket-akademik"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#137356] focus:ring-2 focus:ring-[#137356]/20 focus:outline-none"
            />
            {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#137356] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0f5c45] disabled:opacity-60"
            >
              {submitting ? "Menyimpan..." : "Buat bucket"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface CreateFolderModalProps {
  open: boolean;
  currentPathLabel: string;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (name: string) => Promise<void>;
}

export function CreateFolderModal({
  open,
  currentPathLabel,
  submitting,
  onClose,
  onSubmit,
}: CreateFolderModalProps) {
  if (!open) return null;

  return (
    <CreateFolderModalForm
      currentPathLabel={currentPathLabel}
      submitting={submitting}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  );
}

function CreateFolderModalForm({
  currentPathLabel,
  submitting,
  onClose,
  onSubmit,
}: Omit<CreateFolderModalProps, "open">) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateFolderName(name);
    if (!validation.valid) {
      setError(validation.error ?? "Nama folder tidak valid.");
      return;
    }

    setError(null);
    try {
      await onSubmit(validation.normalized);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Terjadi kesalahan saat membuat folder."
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E6F4F0] text-[#137356]">
              <FolderPlus className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Folder Baru
              </h2>
              <p className="text-xs text-slate-500">
                Lokasi: <span className="font-medium">{currentPathLabel}/</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="folder-name-input"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Nama folder
            </label>
            <input
              id="folder-name-input"
              type="text"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="misal: Data_Mahasiswa"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#137356] focus:ring-2 focus:ring-[#137356]/20 focus:outline-none"
            />
            {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#137356] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0f5c45] disabled:opacity-60"
            >
              {submitting ? "Membuat..." : "Simpan folder"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ConfirmDeleteModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  submitting: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function ConfirmDeleteModal({
  open,
  title,
  description,
  confirmLabel,
  submitting,
  onClose,
  onConfirm,
}: ConfirmDeleteModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <h2 className="text-base font-bold text-slate-900">{title}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              {description}
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={submitting}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
          >
            {submitting ? "Menghapus..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

interface FilePreviewModalProps {
  file: FileRecord | null;
  publicUrl: string | null;
  onClose: () => void;
  onDownload: (file: FileRecord) => void;
}

export function FilePreviewModal({
  file,
  publicUrl,
  onClose,
  onDownload,
}: FilePreviewModalProps) {
  if (!file || !publicUrl) return null;

  const ext = file.extension.toLowerCase();
  const isImage = ext === "jpg" || ext === "jpeg";
  const isPdf = ext === "pdf";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <FileTypeIcon extension={file.extension} />
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-slate-900">
                {file.name}
              </h2>
              <p className="text-xs text-slate-500">
                {file.extension.toUpperCase()} &middot; {formatBytes(file.size)}{" "}
                &middot; Diunggah {formatUploadDate(file.created_at)}
              </p>
            </div>
          </div>

          <div className="ml-4 flex items-center gap-2">
            <a
              href={publicUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Buka Tab</span>
            </a>
            <button
              type="button"
              onClick={() => onDownload(file)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#137356] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0f5c45]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Unduh</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Tutup preview"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-auto bg-slate-100 p-4">
          {isImage ? (
            <div className="flex min-h-[360px] items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={publicUrl}
                alt={file.name}
                className="max-h-[70vh] rounded-lg border border-slate-200 bg-white object-contain shadow-sm"
              />
            </div>
          ) : isPdf ? (
            <iframe
              src={publicUrl}
              title={file.name}
              className="h-[72vh] w-full rounded-lg border border-slate-200 bg-white"
            />
          ) : (
            <div className="flex min-h-[300px] flex-col items-center justify-center rounded-lg border border-slate-200 bg-white p-8 text-center">
              <FileTypeIcon extension={file.extension} className="h-14 w-14" />
              <h3 className="mt-4 text-base font-semibold text-slate-900">
                Pratinjau langsung tidak tersedia untuk format{" "}
                {file.extension.toUpperCase()}
              </h3>
              <p className="mt-1.5 max-w-md text-sm text-slate-500">
                Dokumen Office ({file.extension.toUpperCase()}) dapat diunduh
                langsung ke perangkat Anda atau dibuka melalui tab baru.
              </p>
              <button
                type="button"
                onClick={() => onDownload(file)}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#137356] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0f5c45]"
              >
                <Download className="h-4 w-4" />
                <span>Unduh {file.name}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
