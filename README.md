# Cloud Bucket Storage — Institusi Pendidikan

Aplikasi web simulasi **Cloud Bucket Storage** untuk institusi pendidikan menggunakan **Next.js (App Router)**, **Tailwind CSS**, dan **Supabase** (Database & Storage).

## Fitur Utama

- **Manajemen Bucket**: Membuat bucket baru, berpindah antar bucket dari sidebar, memantau jumlah item dan total kapasitas terpakai, serta menghapus bucket dengan konfirmasi.
- **Manajemen Folder & Subfolder**: Membuat folder bertingkat di dalam bucket dan navigasi melalui breadcrumb yang dapat diklik.
- **Upload File ke Supabase Storage**: Mendukung *drag-and-drop* serta tombol **Unggah file** dengan validasi format **PDF, DOCX, XLSX, dan JPG/JPEG**.
- **Preview, Unduh & Hapus File**: Melihat pratinjau langsung file PDF dan JPG/JPEG, mengunduh file dengan nama asli, dan menghapus file dari database serta Supabase Storage.
- **Pencarian Real-time**: Mencari folder dan file berdasarkan nama secara *real-time* di bucket aktif maupun lintas seluruh bucket.

## Cara Setup Supabase

1. Buat project baru di [Supabase](https://supabase.com).
2. Buka **SQL Editor** di Supabase Dashboard, lalu salin dan jalankan seluruh isi file [`supabase/schema.sql`](./supabase/schema.sql).
   - Script ini membuat tabel `buckets`, `folders`, `files`, RLS policies, dan bucket fisik `cloud-storage` di Supabase Storage.
3. Salin `.env.example` menjadi `.env.local` dan isi kredensial project Supabase Anda:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

4. Jalankan server pengembangan:

```bash
npm install
npm run dev
```

Buka `http://localhost:3000` di browser.
