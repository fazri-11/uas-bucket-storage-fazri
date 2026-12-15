import {
  FileImage,
  FileSpreadsheet,
  FileText,
  File as FileGenericIcon,
} from "lucide-react";

interface FileTypeIconProps {
  extension: string;
  className?: string;
}

export function FileTypeIcon({ extension, className = "" }: FileTypeIconProps) {
  const ext = extension.toLowerCase();

  if (ext === "pdf") {
    return (
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600 ring-1 ring-red-200/70 ${className}`}
        title="PDF Document"
      >
        <FileText className="h-5 w-5" />
      </div>
    );
  }

  if (ext === "docx") {
    return (
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 ring-1 ring-blue-200/70 ${className}`}
        title="Word Document (DOCX)"
      >
        <FileText className="h-5 w-5" />
      </div>
    );
  }

  if (ext === "xlsx") {
    return (
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-[#137356] ring-1 ring-emerald-200/70 ${className}`}
        title="Excel Spreadsheet (XLSX)"
      >
        <FileSpreadsheet className="h-5 w-5" />
      </div>
    );
  }

  if (ext === "jpg" || ext === "jpeg") {
    return (
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 ring-1 ring-amber-200/70 ${className}`}
        title="JPEG Image"
      >
        <FileImage className="h-5 w-5" />
      </div>
    );
  }

  return (
    <div
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 ring-1 ring-slate-200 ${className}`}
    >
      <FileGenericIcon className="h-5 w-5" />
    </div>
  );
}
