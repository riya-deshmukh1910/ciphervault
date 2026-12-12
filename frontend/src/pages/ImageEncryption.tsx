import { useState } from "react";
import { ArrowRight, Download, FileLock2, ImageIcon, Lock, Unlock } from "lucide-react";
import { PageHeader, SecurityPill } from "@/components/ui/Brand";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { PasswordInput } from "@/components/ui/Field";
import { Alert } from "@/components/ui/Feedback";
import { Dropzone } from "@/components/ui/Dropzone";
import { InfoStrip, ResultHeader, ResultIdle, ResultPanel } from "@/components/ui/Result";
import { Tabs } from "@/components/ui/Tabs";
import { imageCryptoApi } from "@/services/endpoints";
import { useToast } from "@/context/ToastContext";
import { useBlobUrl, useImageFile } from "@/hooks/useImageFile";
import { getErrorMessage } from "@/utils/errors";
import { downloadBlob, formatBytes } from "@/utils/format";

const MAX_BYTES = 15 * 1024 * 1024;
type Tab = "encrypt" | "decrypt";

function EncryptTab() {
  const toast = useToast();
  const [file, setFile] = useState<File | null>(null);
  const { info, error: imageError } = useImageFile(file);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ blob: Blob; fileName: string } | null>(null);

  const run = async () => {
    setError(null);
    setResult(null);
    if (!file) return setError("Upload an image first.");
    if (password.length < 8) return setError("Use an encryption password of at least 8 characters.");
    setBusy(true);
    try {
      const res = await imageCryptoApi.encrypt(file, password);
      setResult({ blob: res.blob, fileName: res.fileName ?? `${file.name}.cvault` });
      toast.success("Image encrypted.");
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader title="Original Image" description="The complete file is encrypted, not just the pixels." icon={<ImageIcon className="h-5 w-5" />} />
        <div className="space-y-4">
          {error && <Alert tone="error">{error}</Alert>}
          <Dropzone
            file={file}
            onFile={(f) => {
              setFile(f);
              setResult(null);
              setError(null);
            }}
            accept="image/png,image/jpeg,.png,.jpg,.jpeg"
            extensions={["png", "jpg", "jpeg"]}
            maxBytes={MAX_BYTES}
            title="Upload Image"
            hint="Drag & drop an image here"
            supports="Supports: JPG, JPEG, PNG · up to 15 MB"
            onReject={setError}
          />
          {imageError && <Alert tone="error" title="Invalid image">{imageError}</Alert>}
          {info && (
            <div className="overflow-hidden rounded-xl border border-brand-100 bg-lavender-50">
              <img src={info.url} alt="Preview" className="max-h-56 w-full object-contain" />
              <p className="border-t border-brand-100 p-2.5 text-center text-xs text-slate-600">{info.width} × {info.height} px</p>
            </div>
          )}
          <PasswordInput id="img-enc-password" label="Password" autoComplete="off" placeholder="Choose a strong password" hint="You need this exact password to decrypt the file." value={password} onChange={(e) => setPassword(e.target.value)} />
          <Button size="lg" className="w-full" onClick={run} loading={busy} disabled={!file} iconRight={<ArrowRight className="h-5 w-5" />}>
            Encrypt Image
          </Button>
        </div>
      </Card>

      <ResultPanel state={result ? "success" : "idle"} className="self-start">
        {result ? (
          <div className="space-y-5">
            <ResultHeader title="Image Encrypted!" />
            <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-white p-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-600/10 text-brand-600"><FileLock2 className="h-5 w-5" /></span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-navy-900">{result.fileName}</p>
                <p className="text-xs text-slate-500">{formatBytes(result.blob.size)}</p>
              </div>
            </div>
            <Button className="w-full" onClick={() => downloadBlob(result.blob, result.fileName)} icon={<Download className="h-4 w-4" />}>Download Encrypted File</Button>
            <InfoStrip>Stored in a versioned format with salt, nonce and authenticated ciphertext (AES-256-GCM).</InfoStrip>
          </div>
        ) : (
          <ResultIdle icon={<FileLock2 className="h-7 w-7" />} title="Your encrypted file will appear here" text="The output is binary data, so there's no preview — it isn't a valid image until decrypted." />
        )}
      </ResultPanel>
    </div>
  );
}

function DecryptTab() {
  const toast = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ blob: Blob; fileName: string } | null>(null);
  const url = useBlobUrl(result?.blob ?? null);

  const run = async () => {
    setError(null);
    setResult(null);
    if (!file) return setError("Upload an encrypted .cvault file first.");
    if (!password) return setError("Enter the password.");
    setBusy(true);
    try {
      const res = await imageCryptoApi.decrypt(file, password);
      const fallback = file.name.replace(/\.cvault$/i, "") || "recovered-image";
      setResult({ blob: res.blob, fileName: res.fileName ?? fallback });
      toast.success("Image recovered.");
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader title="Encrypted File" description="Upload a .cvault file created by CipherVault." icon={<FileLock2 className="h-5 w-5" />} />
        <div className="space-y-4">
          {error && <Alert tone="error" title="Decryption failed">{error}</Alert>}
          <Dropzone
            file={file}
            onFile={(f) => {
              setFile(f);
              setResult(null);
              setError(null);
            }}
            accept=".cvault"
            extensions={["cvault"]}
            maxBytes={MAX_BYTES + 1024}
            title="Upload Encrypted File"
            hint="Drag & drop a .cvault file here"
            supports="Supports: .cvault"
            icon={<FileLock2 className="h-7 w-7" />}
            onReject={setError}
          />
          <PasswordInput id="img-dec-password" label="Password" autoComplete="off" placeholder="Password used to encrypt" value={password} onChange={(e) => setPassword(e.target.value)} />
          <Button size="lg" className="w-full" onClick={run} loading={busy} disabled={!file} iconRight={<ArrowRight className="h-5 w-5" />}>
            Decrypt Image
          </Button>
        </div>
      </Card>

      <ResultPanel state={result && url ? "success" : "idle"} className="self-start">
        {result && url ? (
          <div className="space-y-5">
            <ResultHeader title="Image Recovered!" />
            <img src={url} alt="Recovered" className="max-h-64 w-full rounded-xl border border-emerald-200 bg-white object-contain" />
            <p className="text-center text-xs text-slate-600">{result.fileName} · {formatBytes(result.blob.size)}</p>
            <Button className="w-full" onClick={() => downloadBlob(result.blob, result.fileName)} icon={<Download className="h-4 w-4" />}>Download Recovered Image</Button>
            <InfoStrip>The original file bytes were restored and verified as unmodified.</InfoStrip>
          </div>
        ) : (
          <ResultIdle icon={<ImageIcon className="h-7 w-7" />} title="Your recovered image will appear here" />
        )}
      </ResultPanel>
    </div>
  );
}

export default function ImageEncryption() {
  const [tab, setTab] = useState<Tab>("encrypt");
  return (
    <>
      <PageHeader
        title="Image Encryption"
        description="Encrypt a whole image into a protected .cvault file, and restore it with your password."
        icon={<FileLock2 className="h-7 w-7" />}
        badge={<SecurityPill>AES-256</SecurityPill>}
        actions={
          <Tabs
            groupId="imgcrypto"
            active={tab}
            onChange={setTab}
            tabs={[
              { id: "encrypt", label: "Encrypt", icon: <Lock className="h-4 w-4" /> },
              { id: "decrypt", label: "Decrypt", icon: <Unlock className="h-4 w-4" /> },
            ]}
          />
        }
      />
      {tab === "encrypt" ? <EncryptTab /> : <DecryptTab />}
    </>
  );
}
