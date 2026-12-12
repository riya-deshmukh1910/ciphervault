import { useState } from "react";
import { ArrowRight, Check, Copy, Download, FileText, Lock, Trash2, Type, Unlock } from "lucide-react";
import { PageHeader, SecurityPill } from "@/components/ui/Brand";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { PasswordInput } from "@/components/ui/Field";
import { Alert } from "@/components/ui/Feedback";
import { InfoStrip, ResultHeader, ResultIdle, ResultPanel } from "@/components/ui/Result";
import { Tabs } from "@/components/ui/Tabs";
import { textApi } from "@/services/endpoints";
import { useToast } from "@/context/ToastContext";
import { useCopy } from "@/hooks/useCopy";
import { getErrorMessage } from "@/utils/errors";
import { downloadText } from "@/utils/format";

type Mode = "encrypt" | "decrypt";

const MAX_PLAINTEXT = 5000;
const MAX_CIPHERTEXT = 20000;

export default function TextEncryption() {
  const toast = useToast();
  const { copy, copied } = useCopy();

  const [mode, setMode] = useState<Mode>("encrypt");
  const [input, setInput] = useState("");
  const [password, setPassword] = useState("");
  const [result, setResult] = useState<{ kind: Mode; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const limit = mode === "encrypt" ? MAX_PLAINTEXT : MAX_CIPHERTEXT;

  const switchMode = (m: Mode) => {
    setMode(m);
    setInput("");
    setResult(null);
    setError(null);
  };

  const run = async () => {
    setError(null);
    if (!input.trim()) {
      setError(mode === "encrypt" ? "Enter the message you want to encrypt." : "Paste the encrypted text you want to decrypt.");
      return;
    }
    if (!password || (mode === "encrypt" && password.length < 8)) {
      setError(password ? "Use a password of at least 8 characters." : "Enter a password.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "encrypt") {
        const res = await textApi.encrypt(input, password);
        setResult({ kind: "encrypt", text: res.ciphertext });
        toast.success("Message encrypted.");
      } else {
        const res = await textApi.decrypt(input.trim(), password);
        setResult({ kind: "decrypt", text: res.plaintext });
        toast.success("Message decrypted.");
      }
    } catch (e) {
      setResult(null);
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const clearAll = () => {
    setInput("");
    setPassword("");
    setResult(null);
    setError(null);
  };

  return (
    <>
      <PageHeader
        title="Text Encryption & Decryption"
        description="Convert your messages into secure, unreadable text."
        icon={<Type className="h-7 w-7" />}
        badge={<SecurityPill>AES-256</SecurityPill>}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <Tabs
            groupId="text"
            fullWidth
            active={mode}
            onChange={switchMode}
            tabs={[
              { id: "encrypt", label: "Encrypt", icon: <Lock className="h-4 w-4" /> },
              { id: "decrypt", label: "Decrypt", icon: <Unlock className="h-4 w-4" /> },
            ]}
          />

          <Card>
            <div className="space-y-4">
              {error && <Alert tone="error">{error}</Alert>}

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="text-input" className="text-base font-semibold text-navy-900">
                    {mode === "encrypt" ? "Your Message" : "Encrypted Text"}
                  </label>
                  <span className="text-xs text-slate-500">
                    {input.length.toLocaleString()}/{limit.toLocaleString()}
                  </span>
                </div>
                <textarea
                  id="text-input"
                  value={input}
                  maxLength={limit}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={mode === "encrypt" ? "Enter your confidential message…" : "Paste the encrypted text here…"}
                  className="min-h-[170px] w-full resize-y rounded-xl border border-brand-200 bg-lavender-50 p-3.5 text-sm text-navy-900 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                />
              </div>

              <div className="rounded-xl bg-lavender-50 p-3.5">
                <PasswordInput
                  id="text-password"
                  label="Password"
                  autoComplete="off"
                  placeholder={mode === "encrypt" ? "Choose a strong password" : "Password used to encrypt"}
                  hint={mode === "encrypt" ? "Needed again to decrypt. It cannot be recovered if you forget it." : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="bg-white"
                />
              </div>

              <Button size="lg" className="w-full" loading={busy} onClick={run} iconRight={<ArrowRight className="h-5 w-5" />}>
                {mode === "encrypt" ? "Encrypt Message" : "Decrypt Message"}
              </Button>
              <Button variant="secondary" size="sm" onClick={clearAll} icon={<Trash2 className="h-4 w-4" />}>
                Clear
              </Button>
            </div>
          </Card>
        </div>

        <ResultPanel state={result ? "success" : "idle"} className="self-start lg:mt-[3.75rem]">
          {result ? (
            <div className="space-y-5">
              <ResultHeader title={result.kind === "encrypt" ? "Encryption Successful!" : "Decryption Successful!"} />

              {result.kind === "encrypt" ? (
                <div className="relative rounded-xl bg-navy-900 p-4 pr-12">
                  <p className="max-h-44 overflow-auto break-all font-mono text-sm leading-relaxed text-white scroll-thin">{result.text}</p>
                  <button
                    onClick={() => copy(result.text)}
                    aria-label="Copy to clipboard"
                    className="absolute right-3 top-3 rounded-lg bg-white/10 p-2 text-white hover:bg-white/20"
                  >
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  </button>
                </div>
              ) : (
                <div className="rounded-xl border border-emerald-200 bg-white p-4">
                  <p className="max-h-44 overflow-auto whitespace-pre-wrap break-words text-sm text-navy-900 scroll-thin">{result.text}</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <Button variant="secondary" onClick={() => copy(result.text)} icon={copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}>
                  {copied ? "Copied" : "Copy"}
                </Button>
                <Button
                  onClick={() => downloadText(result.text, result.kind === "encrypt" ? "encrypted-message.txt" : "decrypted-message.txt")}
                  icon={<Download className="h-4 w-4" />}
                >
                  Download
                </Button>
              </div>

              <InfoStrip>
                {result.kind === "encrypt"
                  ? "Your message is now securely encrypted using AES-256-GCM."
                  : "The password was correct and the message was verified as unmodified (AES-256-GCM)."}
              </InfoStrip>
            </div>
          ) : (
            <ResultIdle
              icon={<FileText className="h-7 w-7" />}
              title="Your result will appear here"
              text="A fresh salt and nonce are generated for every encryption, and the key is derived from your password with Argon2id."
            />
          )}
        </ResultPanel>
      </div>
    </>
  );
}
