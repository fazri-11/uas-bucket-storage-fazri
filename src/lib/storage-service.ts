import { getSupabaseClient, STORAGE_BUCKET_ID } from "@/lib/supabase";
import { sanitizeStorageSegment, validateSupportedFile } from "@/lib/formatters";
import type {
  BucketRecord,
  BucketWithStats,
  FileRecord,
  FolderRecord,
  SearchFileResult,
  SearchFolderResult,
} from "@/types/storage";

/**
 * Mengambil seluruh bucket beserta statistik jumlah item, file, folder, dan total ukuran.
 */
export async function fetchBucketsWithStats(): Promise<{
  buckets: BucketWithStats[];
  totalBytes: number;
}> {
  const supabase = getSupabaseClient();

  const [bucketsRes, foldersRes, filesRes] = await Promise.all([
    supabase
      .from("buckets")
      .select("id, name, created_at")
      .order("created_at", { ascending: true }),
    supabase.from("folders").select("id, bucket_id"),
    supabase.from("files").select("id, bucket_id, size"),
  ]);

  if (bucketsRes.error) {
    throw new Error(`Gagal memuat daftar bucket: ${bucketsRes.error.message}`);
  }
  if (foldersRes.error) {
    throw new Error(`Gagal memuat statistik folder: ${foldersRes.error.message}`);
  }
  if (filesRes.error) {
    throw new Error(`Gagal memuat statistik file: ${filesRes.error.message}`);
  }

  const folderCounts = new Map<string, number>();
  for (const folder of foldersRes.data ?? []) {
    folderCounts.set(
      folder.bucket_id,
      (folderCounts.get(folder.bucket_id) ?? 0) + 1
    );
  }

  const fileCounts = new Map<string, number>();
  const bucketSizes = new Map<string, number>();
  let totalBytes = 0;

  for (const file of filesRes.data ?? []) {
    const fileSize = Number(file.size) || 0;
    fileCounts.set(file.bucket_id, (fileCounts.get(file.bucket_id) ?? 0) + 1);
    bucketSizes.set(
      file.bucket_id,
      (bucketSizes.get(file.bucket_id) ?? 0) + fileSize
    );
    totalBytes += fileSize;
  }

  const buckets: BucketWithStats[] = (bucketsRes.data ?? []).map((bucket) => {
    const fileCount = fileCounts.get(bucket.id) ?? 0;
    const folderCount = folderCounts.get(bucket.id) ?? 0;
    return {
      ...bucket,
      file_count: fileCount,
      folder_count: folderCount,
      item_count: fileCount + folderCount,
      total_size: bucketSizes.get(bucket.id) ?? 0,
    };
  });

  return { buckets, totalBytes };
}

/**
 * Membuat bucket baru di database metadata.
 */
export async function createBucket(name: string): Promise<BucketRecord> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from("buckets")
    .insert({ name })
    .select("id, name, created_at")
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new Error(`Bucket "${name}" sudah ada. Gunakan nama lain.`);
    }
    throw new Error(`Gagal membuat bucket: ${error.message}`);
  }

  return data;
}

/**
 * Menghapus bucket beserta seluruh file di Supabase Storage dan metadata folder/file.
 */
export async function deleteBucket(bucketId: string): Promise<void> {
  const supabase = getSupabaseClient();

  const { data: files, error: fetchError } = await supabase
    .from("files")
    .select("storage_path")
    .eq("bucket_id", bucketId);

  if (fetchError) {
    throw new Error(
      `Gagal memeriksa isi bucket sebelum menghapus: ${fetchError.message}`
    );
  }

  const paths = (files ?? []).map((f) => f.storage_path).filter(Boolean);

  if (paths.length > 0) {
    for (let i = 0; i < paths.length; i += 100) {
      const chunk = paths.slice(i, i + 100);
      const { error: storageError } = await supabase.storage
        .from(STORAGE_BUCKET_ID)
        .remove(chunk);
      if (storageError) {
        throw new Error(
          `Gagal menghapus objek dari Supabase Storage: ${storageError.message}`
        );
      }
    }
  }

  const { error: deleteError } = await supabase
    .from("buckets")
    .delete()
    .eq("id", bucketId);

  if (deleteError) {
    throw new Error(`Gagal menghapus bucket: ${deleteError.message}`);
  }
}

/**
 * Mengambil daftar folder dan file di direktori saat ini pada sebuah bucket.
 */
export async function fetchFolderContents(
  bucketId: string,
  folderId: string | null
): Promise<{
  folders: FolderRecord[];
  files: FileRecord[];
}> {
  const supabase = getSupabaseClient();

  const folderQuery = supabase
    .from("folders")
    .select("id, bucket_id, parent_id, name, created_at")
    .eq("bucket_id", bucketId)
    .order("name", { ascending: true });

  const fileQuery = supabase
    .from("files")
    .select(
      "id, bucket_id, folder_id, name, size, mime_type, extension, storage_path, created_at"
    )
    .eq("bucket_id", bucketId)
    .order("created_at", { ascending: false });

  const [foldersRes, filesRes] = await Promise.all([
    folderId ? folderQuery.eq("parent_id", folderId) : folderQuery.is("parent_id", null),
    folderId ? fileQuery.eq("folder_id", folderId) : fileQuery.is("folder_id", null),
  ]);

  if (foldersRes.error) {
    throw new Error(`Gagal memuat daftar folder: ${foldersRes.error.message}`);
  }
  if (filesRes.error) {
    throw new Error(`Gagal memuat daftar file: ${filesRes.error.message}`);
  }

  return {
    folders: foldersRes.data ?? [],
    files: (filesRes.data ?? []).map((f) => ({
      ...f,
      size: Number(f.size) || 0,
    })),
  };
}

/**
 * Mengambil seluruh folder dalam suatu bucket (untuk membangun breadcrumb dan navigasi).
 */
export async function fetchBucketFolders(
  bucketId: string
): Promise<FolderRecord[]> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from("folders")
    .select("id, bucket_id, parent_id, name, created_at")
    .eq("bucket_id", bucketId)
    .order("name", { ascending: true });

  if (error) {
    throw new Error(`Gagal memuat struktur folder: ${error.message}`);
  }

  return data ?? [];
}

/**
 * Membuat folder baru di dalam bucket atau subfolder.
 */
export async function createFolder(
  bucketId: string,
  parentId: string | null,
  name: string
): Promise<FolderRecord> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from("folders")
    .insert({
      bucket_id: bucketId,
      parent_id: parentId,
      name,
    })
    .select("id, bucket_id, parent_id, name, created_at")
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new Error(`Folder "${name}" sudah ada di lokasi ini.`);
    }
    throw new Error(`Gagal membuat folder: ${error.message}`);
  }

  return data;
}

/**
 * Menghapus folder beserta subfolder dan file di dalamnya dari Supabase Storage & Database.
 */
export async function deleteFolder(
  bucketId: string,
  folderId: string
): Promise<void> {
  const supabase = getSupabaseClient();

  const allFolders = await fetchBucketFolders(bucketId);
  const childrenMap = new Map<string, string[]>();
  for (const folder of allFolders) {
    if (folder.parent_id) {
      const list = childrenMap.get(folder.parent_id) ?? [];
      list.push(folder.id);
      childrenMap.set(folder.parent_id, list);
    }
  }

  const targetFolderIds: string[] = [];
  const queue: string[] = [folderId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    targetFolderIds.push(current);
    const children = childrenMap.get(current) ?? [];
    queue.push(...children);
  }

  const { data: files, error: filesError } = await supabase
    .from("files")
    .select("storage_path")
    .in("folder_id", targetFolderIds);

  if (filesError) {
    throw new Error(
      `Gagal memeriksa file di dalam folder: ${filesError.message}`
    );
  }

  const paths = (files ?? []).map((f) => f.storage_path).filter(Boolean);
  if (paths.length > 0) {
    for (let i = 0; i < paths.length; i += 100) {
      const chunk = paths.slice(i, i + 100);
      const { error: storageError } = await supabase.storage
        .from(STORAGE_BUCKET_ID)
        .remove(chunk);
      if (storageError) {
        throw new Error(
          `Gagal menghapus file di Supabase Storage: ${storageError.message}`
        );
      }
    }
  }

  const { error: deleteError } = await supabase
    .from("folders")
    .delete()
    .eq("id", folderId);

  if (deleteError) {
    throw new Error(`Gagal menghapus folder: ${deleteError.message}`);
  }
}

/**
 * Mengunggah file ke Supabase Storage dan menyimpan metadatanya ke tabel files.
 */
export async function uploadFileToBucket(
  bucketId: string,
  folderId: string | null,
  file: File
): Promise<FileRecord> {
  const validation = validateSupportedFile(file);
  if (!validation.valid || !validation.extension) {
    throw new Error(validation.error ?? "Format file tidak valid.");
  }

  const supabase = getSupabaseClient();
  const safeName = sanitizeStorageSegment(file.name) || `file.${validation.extension}`;
  const uniqueId =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const storagePath = `${bucketId}/${folderId ?? "root"}/${uniqueId}-${safeName}`;

  const { error: uploadError } = await supabase.storage
    .from(STORAGE_BUCKET_ID)
    .upload(storagePath, file, {
      contentType: validation.mimeType,
      cacheControl: "3600",
      upsert: false,
    });

  if (uploadError) {
    throw new Error(
      `Gagal mengunggah "${file.name}" ke Supabase Storage: ${uploadError.message}`
    );
  }

  const { data: inserted, error: dbError } = await supabase
    .from("files")
    .insert({
      bucket_id: bucketId,
      folder_id: folderId,
      name: file.name,
      size: file.size,
      mime_type: validation.mimeType,
      extension: validation.extension,
      storage_path: storagePath,
    })
    .select(
      "id, bucket_id, folder_id, name, size, mime_type, extension, storage_path, created_at"
    )
    .single();

  if (dbError) {
    await supabase.storage.from(STORAGE_BUCKET_ID).remove([storagePath]);
    throw new Error(`Gagal menyimpan metadata file: ${dbError.message}`);
  }

  return {
    ...inserted,
    size: Number(inserted.size) || 0,
  };
}

/**
 * Menghapus file dari Supabase Storage dan tabel metadata files.
 */
export async function deleteFileRecord(file: FileRecord): Promise<void> {
  const supabase = getSupabaseClient();

  const { error: storageError } = await supabase.storage
    .from(STORAGE_BUCKET_ID)
    .remove([file.storage_path]);

  if (storageError) {
    throw new Error(
      `Gagal menghapus file dari Supabase Storage: ${storageError.message}`
    );
  }

  const { error: dbError } = await supabase
    .from("files")
    .delete()
    .eq("id", file.id);

  if (dbError) {
    throw new Error(`Gagal menghapus metadata file: ${dbError.message}`);
  }
}

/**
 * Mengambil URL publik untuk preview file di browser.
 */
export function getFilePublicUrl(storagePath: string): string {
  const supabase = getSupabaseClient();
  const { data } = supabase.storage
    .from(STORAGE_BUCKET_ID)
    .getPublicUrl(storagePath);
  return data.publicUrl;
}

/**
 * Mengunduh file sebagai Blob dari Supabase Storage agar nama file asli tetap terjaga.
 */
export async function downloadFileFromStorage(file: FileRecord): Promise<void> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET_ID)
    .download(file.storage_path);

  if (error || !data) {
    throw new Error(
      `Gagal mengunduh file "${file.name}": ${error?.message ?? "Data kosong"}`
    );
  }

  const blobUrl = URL.createObjectURL(data);
  const anchor = document.createElement("a");
  anchor.href = blobUrl;
  anchor.download = file.name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(blobUrl);
}

/**
 * Mencari file dan folder secara real-time di dalam bucket aktif maupun lintas bucket.
 */
export async function searchStorageItems(
  query: string,
  buckets: BucketWithStats[]
): Promise<{
  folders: SearchFolderResult[];
  files: SearchFileResult[];
}> {
  const trimmed = query.trim();
  if (!trimmed) {
    return { folders: [], files: [] };
  }

  const supabase = getSupabaseClient();
  const pattern = `%${trimmed}%`;

  const [matchedFoldersRes, matchedFilesRes, allFoldersRes] = await Promise.all([
    supabase
      .from("folders")
      .select("id, bucket_id, parent_id, name, created_at")
      .ilike("name", pattern)
      .order("name", { ascending: true })
      .limit(100),
    supabase
      .from("files")
      .select(
        "id, bucket_id, folder_id, name, size, mime_type, extension, storage_path, created_at"
      )
      .ilike("name", pattern)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.from("folders").select("id, bucket_id, parent_id, name"),
  ]);

  if (matchedFoldersRes.error) {
    throw new Error(`Gagal mencari folder: ${matchedFoldersRes.error.message}`);
  }
  if (matchedFilesRes.error) {
    throw new Error(`Gagal mencari file: ${matchedFilesRes.error.message}`);
  }
  if (allFoldersRes.error) {
    throw new Error(`Gagal membangun path pencarian: ${allFoldersRes.error.message}`);
  }

  const bucketMap = new Map(buckets.map((b) => [b.id, b.name]));
  const folderMap = new Map(
    (allFoldersRes.data ?? []).map((f) => [f.id, f])
  );

  const buildFolderPath = (bucketId: string, folderId: string | null): string => {
    const bucketName = bucketMap.get(bucketId) ?? "unknown-bucket";
    if (!folderId) {
      return bucketName;
    }

    const segments: string[] = [];
    let currentId: string | null = folderId;
    const visited = new Set<string>();

    while (currentId && !visited.has(currentId)) {
      visited.add(currentId);
      const node = folderMap.get(currentId);
      if (!node) break;
      segments.unshift(node.name);
      currentId = node.parent_id;
    }

    return [bucketName, ...segments].join(" / ");
  };

  const folders: SearchFolderResult[] = (matchedFoldersRes.data ?? []).map(
    (folder) => ({
      ...folder,
      bucket_name: bucketMap.get(folder.bucket_id) ?? "unknown-bucket",
      folder_path: buildFolderPath(folder.bucket_id, folder.parent_id),
    })
  );

  const files: SearchFileResult[] = (matchedFilesRes.data ?? []).map((file) => ({
    ...file,
    size: Number(file.size) || 0,
    bucket_name: bucketMap.get(file.bucket_id) ?? "unknown-bucket",
    folder_path: buildFolderPath(file.bucket_id, file.folder_id),
  }));

  return { folders, files };
}
