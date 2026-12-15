import type { SupportedExtension } from "@/types/storage";

export const ALLOWED_EXTENSIONS: SupportedExtension[] = [
  "pdf",
  "docx",
  "xlsx",
  "jpg",
  "jpeg",
];

export const ALLOWED_MIME_TYPES = new Set<string>([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "image/jpeg",
  "image/pjpeg",
]);

export const ACCEPT_FILE_INPUT =
  ".pdf,.docx,.xlsx,.jpg,.jpeg,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,image/jpeg";

/**
 * Memformat ukuran byte menjadi string yang mudah dibaca (B, KB, MB, GB).
 */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return "0 B";
  }

  const units = ["B", "KB", "MB", "GB", "TB"];
  const exponent = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );
  const value = bytes / Math.pow(1024, exponent);

  if (exponent === 0) {
    return `${Math.round(value)} B`;
  }

  return `${value.toFixed(value >= 100 ? 0 : 1)} ${units[exponent]}`;
}

/**
 * Memformat tanggal ISO menjadi format tanggal Indonesia ringkas.
 */
export function formatUploadDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/**
 * Mengambil ekstensi file lowercase tanpa titik.
 */
export function getFileExtension(fileName: string): string {
  const parts = fileName.trim().split(".");
  if (parts.length < 2) {
    return "";
  }
  return parts[parts.length - 1].toLowerCase();
}

/**
 * Memvalidasi apakah file termasuk format yang diizinkan (PDF, DOCX, XLSX, JPG/JPEG).
 */
export function validateSupportedFile(file: File): {
  valid: boolean;
  extension: SupportedExtension | null;
  mimeType: string;
  error?: string;
} {
  const ext = getFileExtension(file.name);
  const isAllowedExt = (ALLOWED_EXTENSIONS as string[]).includes(ext);

  if (!isAllowedExt) {
    return {
      valid: false,
      extension: null,
      mimeType: file.type,
      error: `Format file "${file.name}" tidak didukung. Hanya menerima PDF, DOCX, XLSX, dan JPG/JPEG.`,
    };
  }

  // Jika browser menyertakan MIME type non-kosong, verifikasi konsistensinya
  // (beberapa OS mengirim application/octet-stream untuk docx/xlsx, jadi ekstensi tetap menjadi acuan utama).
  if (
    file.type &&
    file.type !== "application/octet-stream" &&
    !ALLOWED_MIME_TYPES.has(file.type)
  ) {
    return {
      valid: false,
      extension: null,
      mimeType: file.type,
      error: `Tipe MIME "${file.type}" untuk file "${file.name}" tidak valid. Hanya menerima PDF, DOCX, XLSX, dan JPG/JPEG.`,
    };
  }

  const fallbackMimeMap: Record<SupportedExtension, string> = {
    pdf: "application/pdf",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
  };

  const typedExt = ext as SupportedExtension;

  return {
    valid: true,
    extension: typedExt,
    mimeType: file.type && file.type !== "application/octet-stream" ? file.type : fallbackMimeMap[typedExt],
  };
}

/**
 * Membersihkan nama file untuk dipakai sebagai kunci path di Supabase Storage.
 */
export function sanitizeStorageSegment(value: string): string {
  return value
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/_+/g, "_");
}

/**
 * Validasi nama bucket (huruf kecil, angka, tanda hubung, underscore, 2-48 karakter).
 */
export function validateBucketName(rawName: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const normalized = rawName.trim().toLowerCase();
  if (!normalized) {
    return { valid: false, normalized, error: "Nama bucket wajib diisi." };
  }
  if (normalized.length < 2 || normalized.length > 48) {
    return {
      valid: false,
      normalized,
      error: "Nama bucket harus terdiri dari 2 sampai 48 karakter.",
    };
  }
  if (!/^[a-z0-9][a-z0-9-_]*[a-z0-9]$|^[a-z0-9]{2}$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error:
        "Gunakan huruf kecil, angka, tanda hubung (-), atau garis bawah (_), diawali dan diakhiri huruf/angka.",
    };
  }
  return { valid: true, normalized };
}

/**
 * Validasi nama folder agar aman dan tidak mengandung karakter path separator.
 */
export function validateFolderName(rawName: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const normalized = rawName.trim();
  if (!normalized) {
    return { valid: false, normalized, error: "Nama folder wajib diisi." };
  }
  if (normalized.length > 64) {
    return {
      valid: false,
      normalized,
      error: "Nama folder maksimal 64 karakter.",
    };
  }
  if (/[\\/:*?"<>|]/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Nama folder tidak boleh mengandung karakter \\ / : * ? " < > |',
    };
  }
  return { valid: true, normalized };
}
