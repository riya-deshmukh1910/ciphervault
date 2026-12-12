import { FileLock2, ImageIcon, Link2, ScanSearch, Search, Type, Unlock, type LucideIcon } from "lucide-react";
import { cn } from "@/utils/cn";
import type { OperationType } from "@/types";

const map: Record<OperationType, { icon: LucideIcon; tone: string }> = {
  text_encrypt: { icon: Type, tone: "bg-orange-100 text-orange-600" },
  text_decrypt: { icon: Unlock, tone: "bg-orange-100 text-orange-600" },
  image_encode: { icon: ImageIcon, tone: "bg-rose-100 text-rose-600" },
  image_extract: { icon: Search, tone: "bg-rose-100 text-rose-600" },
  image_encrypt: { icon: FileLock2, tone: "bg-indigo-100 text-indigo-600" },
  image_decrypt: { icon: Unlock, tone: "bg-indigo-100 text-indigo-600" },
  link_create: { icon: Link2, tone: "bg-sky-100 text-sky-600" },
  security_scan: { icon: ScanSearch, tone: "bg-emerald-100 text-emerald-600" },
};

/** Coloured round icon for an activity row. */
export function OperationIcon({ operation }: { operation: OperationType }) {
  const { icon: Icon, tone } = map[operation];
  return (
    <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full", tone)}>
      <Icon className="h-5 w-5" />
    </span>
  );
}
