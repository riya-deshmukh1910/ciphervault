import { useState } from "react";
import { ArrowRight, Check, Copy, Download, EyeOff, ImageIcon, Layers, Search, Upload } from "lucide-react";
import { PageHeader, SecurityPill } from "@/components/ui/Brand";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { PasswordInput } from "@/components/ui/Field";
import { Alert, ProgressBar } from "@/components/ui/Feedback";
import { Dropzone } from "@/components/ui/Dropzone";
import { InfoStrip, ResultHeader, ResultIdle, ResultPanel } from "@/components/ui/Result";
import { Tabs } from "@/components/ui/Tabs";
import { stegoApi } from "@/services/endpoints";
import { useToast } from "@/context/ToastContext";
import { useCopy } from "@/hooks/useCopy";
import { useBlobUrl, useImageFile } from "@/hooks/useImageFile";
import { getErrorMessage } from "@/utils/errors";
import { downloadBlob, formatBytes } from "@/utils/format";
import { maxMessageBytes, utf8Length } from "@/utils/stego";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

type Tab = "hide" | "extract";

const limitations = (
  <Alert tone="warning" title="About LSB steganography">
    LSB embedding is <strong>not undetectable</strong>. Statistical tools can sometimes reveal it, and re-saving as JPEG or resizing destroys the hidden data. That is why your message is encrypted first: even if the payload is found, it can't be read without the password.
  </Alert>
);

function HideTab() {
  const toast = useToast();
  const [file, setFile] = useState<File | null>(null);
  const { info, error: imageError } = useImageFile(file);
  const [message, setMessage] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ blob: Blob; fileName: string } | null>(null);
  const resultUrl = useBlobUrl(result?.blob ?? null);

  const capacity = info ? maxMessageBytes(info.width, info.height) : 0;
  const used = utf8Length(message);
  const pct = capacity > 0 ? (used / capacity) * 100 : 0;
  const overCapacity = !!info && used > capacity;
  const previewUrl = resultUrl ?? info?.url ?? null;

  const onFile = (f: File | null) => {
    setFile(f);
    setResult(null);
    setError(null);
  };

  const hide = async () => {
    setError(null);
    if (!file || !info) return setError("Upload a valid PNG image first.");
    if (!message) return setError("Enter the secret message to hide.");
    if (password.length < 8) return setError("Use an encryption password of at least 8 characters.");
    if (overCapacity) return setError("The message is too large for this image. Use a bigger image or a shorter message.");

    setBusy(true);
    setProgress(0);
    setResult(null);
    try {
      const res = await stegoApi.hide(file, message, password, setProgress);
      const baseName = file.name.replace(/\.png$/i, "");
      setResult({ blob: res.blob, fileName: res.fileName ?? `${baseName}-encoded.png` });
      toast.success("Message hidden. Your encoded image is ready.");
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {/* 1. Upload */}
      <Card>
        <CardHeader title="Cover Image" description="The PNG that will carry your message." icon={<Upload className="h-5 w-5" />} />
        <div className="space-y-4">
          <Dropzone
            file={file}
            onFile={onFile}
            accept="image/png,.png"
            extensions={["png"]}
            maxBytes={MAX_IMAGE_BYTES}
            title="Upload Image"
            hint="Drag & drop an image here"
            supports="Supports: PNG · up to 10 MB"
            onReject={setError}
          />
          {imageError && <Alert tone="error" title="Invalid image">{imageError}</Alert>}
          {info && file && (
            <div className="grid grid-cols-3 divide-x divide-brand-100 rounded-xl border border-brand-100 bg-lavender-50 text-center text-xs">
              <div className="p-2.5"><p className="text-slate-500">Dimensions</p><p className="font-semibold text-navy-900">{info.width} × {info.height}</p></div>
              <div className="p-2.5"><p className="text-slate-500">File size</p><p className="font-semibold text-navy-900">{formatBytes(file.size)}</p></div>
              <div className="p-2.5"><p className="text-slate-500">Capacity</p><p className="font-semibold text-navy-900">{formatBytes(capacity)}</p></div>
            </div>
          )}
        </div>
      </Card>

      {/* 2. Message */}
      <Card>
        <CardHeader title="Secret Message" description="Encrypted with AES-256-GCM before embedding." icon={<EyeOff className="h-5 w-5" />} />
        <div className="space-y-4">
          {error && <Alert tone="error">{error}</Alert>}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="stego-message" className="text-sm font-medium text-navy-800">Message</label>
              <span className={`text-xs ${overCapacity ? "text-rose-600" : "text-slate-500"}`}>
                {info ? `${used.toLocaleString()} / ${capacity.toLocaleString()} bytes` : `${used.toLocaleString()} bytes`}
              </span>
            </div>
            <textarea
              id="stego-message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Type the message you want to hide…"
              className="min-h-[120px] w-full resize-y rounded-xl border border-brand-200 bg-lavender-50 p-3.5 text-sm text-navy-900 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/30"
            />
          </div>

          {info && <ProgressBar value={pct} tone={overCapacity ? "danger" : "brand"} label="Payload capacity used" />}
          {overCapacity && <p className="-mt-2 text-xs text-rose-600">Message exceeds the capacity of this image.</p>}

          <PasswordInput id="stego-password" label="Password" autoComplete="off" placeholder="Used to encrypt the message" value={password} onChange={(e) => setPassword(e.target.value)} />

          {busy && <ProgressBar value={progress < 100 ? progress : 100} label={progress < 100 ? `Uploading image… ${progress}%` : "Encrypting and embedding…"} />}

          <Button size="lg" className="w-full" onClick={hide} loading={busy} disabled={!info || overCapacity} iconRight={<ArrowRight className="h-5 w-5" />}>
            Hide Message in Image
          </Button>
        </div>
      </Card>

      {/* 3. Preview */}
      <div className="space-y-6">
        <Card>
          <CardHeader title="Preview" description={result ? "Encoded image — ready to download." : "Shows your cover image, then the encoded result."} icon={<ImageIcon className="h-5 w-5" />} />
          <div className="space-y-4">
            {previewUrl ? (
              <img src={previewUrl} alt={result ? "Encoded result" : "Cover preview"} className="max-h-64 w-full rounded-xl border border-brand-100 bg-lavender-50 object-contain" />
            ) : (
              <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-brand-300 bg-lavender-50 text-sm text-slate-500">No image yet</div>
            )}
            {result && (
              <>
                <Alert tone="success" title="Success">Message hidden. Keep the image as PNG — JPEG compression destroys the data.</Alert>
                <p className="text-xs text-slate-600">{result.fileName} · {formatBytes(result.blob.size)}</p>
              </>
            )}
            <Button variant="secondary" className="w-full" disabled={!result} onClick={() => result && downloadBlob(result.blob, result.fileName)} icon={<Download className="h-4 w-4" />}>
              Download Encoded Image
            </Button>
          </div>
        </Card>
        {limitations}
      </div>
    </div>
  );
}

function ExtractTab() {
  const toast = useToast();
  const { copy, copied } = useCopy();
  const [file, setFile] = useState<File | null>(null);
  const { info, error: imageError } = useImageFile(file);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const extract = async () => {
    setError(null);
    setMessage(null);
    if (!file) return setError("Upload the encoded PNG first.");
    if (!password) return setError("Enter the password used when hiding the message.");
    setBusy(true);
    try {
      const res = await stegoApi.extract(file, password);
      setMessage(res.message);
      toast.success("Hidden message recovered.");
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader title="Encoded Image" description="Upload a PNG that contains a CipherVault message." icon={<Search className="h-5 w-5" />} />
        <div className="space-y-4">
          {error && <Alert tone="error" title="Extraction failed">{error}</Alert>}
          <Dropzone
            file={file}
            onFile={(f) => {
              setFile(f);
              setMessage(null);
              setError(null);
            }}
            accept="image/png,.png"
            extensions={["png"]}
            maxBytes={MAX_IMAGE_BYTES}
            title="Upload Encoded Image"
            hint="Drag & drop the encoded PNG here"
            supports="Supports: PNG · up to 10 MB"
            onReject={setError}
          />
          {imageError && <Alert tone="error" title="Invalid image">{imageError}</Alert>}
          {info && <img src={info.url} alt="Encoded preview" className="max-h-52 w-full rounded-xl border border-brand-100 bg-lavender-50 object-contain" />}
          <PasswordInput id="extract-password" label="Password" autoComplete="off" placeholder="Password used to hide the message" value={password} onChange={(e) => setPassword(e.target.value)} />
          <Button size="lg" className="w-full" onClick={extract} loading={busy} disabled={!info} iconRight={<ArrowRight className="h-5 w-5" />}>
            Extract Message
          </Button>
        </div>
      </Card>

      <div className="space-y-6">
        <ResultPanel state={message !== null ? "success" : "idle"}>
          {message !== null ? (
            <div className="space-y-5">
              <ResultHeader title="Message Recovered!" />
              <div className="rounded-xl border border-emerald-200 bg-white p-4">
                <p className="max-h-48 overflow-auto whitespace-pre-wrap break-words text-sm text-navy-900 scroll-thin">{message}</p>
              </div>
              <Button variant="secondary" className="w-full" onClick={() => copy(message)} icon={copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}>
                {copied ? "Copied" : "Copy message"}
              </Button>
              <InfoStrip>The payload was found and authenticated with AES-256-GCM.</InfoStrip>
            </div>
          ) : (
            <ResultIdle icon={<EyeOff className="h-7 w-7" />} title="The secret message will appear here" text="It is shown only after the hidden payload is found and the password is verified." />
          )}
        </ResultPanel>
        {limitations}
      </div>
    </div>
  );
}

export default function Steganography() {
  const [tab, setTab] = useState<Tab>("hide");
  return (
    <>
      <PageHeader
        title="Image Steganography"
        description="Hide secret messages inside images."
        icon={<Layers className="h-7 w-7" />}
        badge={<SecurityPill>AES-256</SecurityPill>}
        actions={
          <Tabs
            groupId="stego"
            active={tab}
            onChange={setTab}
            tabs={[
              { id: "hide", label: "Hide Message" },
              { id: "extract", label: "Extract Message" },
            ]}
          />
        }
      />
      {tab === "hide" ? <HideTab /> : <ExtractTab />}
    </>
  );
}
