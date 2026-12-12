import { useCallback, useState } from "react";
import { useToast } from "@/context/ToastContext";

/** Copy text to the clipboard and expose a short-lived "copied" flag for button feedback. */
export function useCopy() {
  const toast = useToast();
  const [copied, setCopied] = useState(false);

  const copy = useCallback(
    async (text: string, successMessage = "Copied to clipboard") => {
      try {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        toast.success(successMessage);
        setTimeout(() => setCopied(false), 1800);
      } catch {
        toast.error("Could not access the clipboard. Copy it manually instead.");
      }
    },
    [toast],
  );

  return { copy, copied };
}
