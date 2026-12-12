import { useEffect, useState } from "react";

export interface ImageFileInfo {
  url: string;
  width: number;
  height: number;
}

/**
 * Creates a preview URL for an image File and reads its pixel dimensions.
 * `error` is set when the browser cannot decode the file (corrupted / not a real image).
 */
export function useImageFile(file: File | null) {
  const [info, setInfo] = useState<ImageFileInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setInfo(null);
    setError(null);
    if (!file) return;

    const url = URL.createObjectURL(file);
    const img = new Image();
    let active = true;
    img.onload = () => {
      if (active) setInfo({ url, width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      if (active) setError("This file could not be read as an image. It may be corrupted or not a real image.");
    };
    img.src = url;

    return () => {
      active = false;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  return { info, error };
}

/** Manage an object URL for a Blob (e.g. an encoded image returned by the server). */
export function useBlobUrl(blob: Blob | null) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) {
      setUrl(null);
      return;
    }
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url;
}
