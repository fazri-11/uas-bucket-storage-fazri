export interface BucketRecord {
  id: string;
  name: string;
  created_at: string;
}

export interface BucketWithStats extends BucketRecord {
  item_count: number;
  file_count: number;
  folder_count: number;
  total_size: number;
}

export interface FolderRecord {
  id: string;
  bucket_id: string;
  parent_id: string | null;
  name: string;
  created_at: string;
}

export interface FileRecord {
  id: string;
  bucket_id: string;
  folder_id: string | null;
  name: string;
  size: number;
  mime_type: string;
  extension: string;
  storage_path: string;
  created_at: string;
}

export type SupportedExtension = "pdf" | "docx" | "xlsx" | "jpg" | "jpeg";

export interface SearchFolderResult extends FolderRecord {
  bucket_name: string;
  folder_path: string;
}

export interface SearchFileResult extends FileRecord {
  bucket_name: string;
  folder_path: string;
}

export interface UploadProgressItem {
  id: string;
  fileName: string;
  size: number;
  status: "uploading" | "success" | "error";
  error?: string;
}
