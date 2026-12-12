import { useRef, useState, type DragEvent, type ReactNode } from "react";
import { FileUp, UploadCloud, X } from "lucide-react";
import { cn } from "@/utils/cn";
import { formatBytes } from "@/utils/format";

interface DropzoneProps {
  file: File | null;
  onFile: (file: File | null) => void;
  /** Value for the <input accept> attribute, e.g. "image/png,.png". */
  accept: string;
  /** Lower-case extensions that are allowed, without dot, e.g. ["png"]. Files outside this list are rejected. */
  extensions: string[];
  title: string;
  /** Line under the title, e.g. "Drag & drop an image here". */
  hint?: string;
  /** Small line at the bottom, e.g. "Supports: PNG · up to 10 MB". */
  supports?: string;
  maxBytes?: number;
  icon?: ReactNode;
  onReject?: (message: string) => void;
}

export function Dropzone({ file, onFile, accept, extensions, title, hint, supports, maxBytes, icon, onReject }: DropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const validate = (f: File | undefined) => {
    if (!f) return;
    const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
    if (!extensions.includes(ext)) {
      onReject?.(`Unsupported file type ".${ext}". Allowed: ${extensions.map((e) => "." + e).join(", ")}.`);
      return;
    }
    if (maxBytes && f.size > maxBytes) {
      onReject?.(`File is too large (${formatBytes(f.size)}). The limit is ${formatBytes(maxBytes)}.`);
      return;
    }
    onFile(f);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    validate(e.dataTransfer.files?.[0]);
  };

  if (file) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-brand-200 bg-lavender-50 p-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-600/10 text-brand-600">
          {icon ?? <FileUp className="h-5 w-5" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-navy-900">{file.name}</p>
          <p className="text-xs text-slate-500">{formatBytes(file.size)}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            onFile(null);
            if (inputRef.current) inputRef.current.value = "";
          }}
          aria-label="Remove file"
          className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => inputRef.current?.click()}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && inputRef.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      className={cn(
        "flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-8 text-center transition",
        dragging ? "border-brand-500 bg-brand-100" : "border-brand-300 bg-lavender-50 hover:border-brand-500 hover:bg-brand-50",
      )}
    >
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-brand-100 text-brand-600">
        {icon ?? <UploadCloud className="h-7 w-7" />}
      </div>
      <p className="text-base font-semibold text-navy-900">{title}</p>
      <p className="mt-1 text-sm text-slate-500">{hint ?? "Drag & drop a file here"}</p>
      <p className="my-2 text-xs text-slate-400">or</p>
      <span className="rounded-lg bg-gradient-to-r from-brand-600 to-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-md shadow-brand-700/20">
        Choose File
      </span>
      {supports && <p className="mt-3 text-xs text-slate-500">{supports}</p>}
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          validate(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}
