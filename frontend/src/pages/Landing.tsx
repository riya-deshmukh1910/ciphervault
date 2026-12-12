import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Binary,
  Fingerprint,
  FileLock2,
  Hash,
  KeyRound,
  Layers,
  Lock,
  Menu,
  ScanSearch,
  Share2,
  ShieldCheck,
  Type,
  Upload,
  X,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "@/components/ui/Brand";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/context/AuthContext";

const features: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Type, title: "Text Encryption", text: "Encrypt messages with AES-256-GCM. Keys are derived from your password with Argon2id, with a fresh salt and nonce every time." },
  { icon: Layers, title: "Image Steganography", text: "Encrypt a message, then embed it inside a PNG using LSB techniques. Capacity is checked before encoding." },
  { icon: FileLock2, title: "Image Encryption", text: "Encrypt entire JPG or PNG files into a versioned, authenticated format — and recover the exact original later." },
  { icon: Share2, title: "Secure Sharing", text: "Share encrypted files through expiring links with optional passwords, one-time access, QR codes and instant revocation." },
  { icon: ScanSearch, title: "Security Analysis", text: "Inspect metadata, run LSB statistics, compute SHA-256 hashes and verify integrity against a trusted reference." },
];

const steps = [
  { icon: Upload, title: "Choose your content", text: "Write a message or upload an image or file." },
  { icon: KeyRound, title: "Set a strong password", text: "Your password derives the encryption key — only you know it." },
  { icon: Lock, title: "Protect it", text: "CipherVault encrypts, hides or shares your data using vetted cryptography." },
  { icon: Fingerprint, title: "Verify and recover", text: "Decrypt, extract or analyze — tampering is detected automatically." },
];

const stack = [
  { group: "Frontend", items: ["React", "TypeScript", "Vite", "Tailwind CSS", "Framer Motion", "Axios"] },
  { group: "Backend", items: ["Python", "FastAPI", "SQLAlchemy", "Pydantic", "Alembic"] },
  { group: "Data & Cloud", items: ["PostgreSQL", "Supabase", "Vercel", "Render"] },
  { group: "Security & Imaging", items: ["AES-256-GCM", "Argon2id", "SHA-256", "JWT", "Pillow", "NumPy"] },
];

const highlights: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Lock, title: "AES-256-GCM", text: "Authenticated encryption detects wrong passwords and modified data." },
  { icon: KeyRound, title: "Argon2id key derivation", text: "Memory-hard hashing slows down password-guessing attacks." },
  { icon: Hash, title: "SHA-256 integrity", text: "Cryptographic fingerprints reveal whether a file has changed." },
  { icon: ShieldCheck, title: "JWT sessions", text: "Signed tokens protect every authenticated API request." },
  { icon: Binary, title: "Secure randomness", text: "Salts, nonces and sharing tokens come from a cryptographically secure generator." },
  { icon: Share2, title: "Hashed share tokens", text: "Only hashes of sharing tokens are stored, and access rules are enforced by the server." },
];

const fade = { hidden: { opacity: 0, y: 24 }, show: { opacity: 1, y: 0 } };

function SectionTitle({ eyebrow, title, text }: { eyebrow: string; title: string; text?: string }) {
  return (
    <div className="mx-auto mb-12 max-w-2xl text-center">
      <p className="text-sm font-semibold uppercase tracking-widest text-brand-400">{eyebrow}</p>
      <h2 className="mt-3 text-3xl font-bold text-white sm:text-4xl">{title}</h2>
      {text && <p className="mt-4 text-slate-400">{text}</p>}
    </div>
  );
}

export default function Landing() {
  const { user } = useAuth();
  const [menu, setMenu] = useState(false);

  const links = [
    { href: "#features", label: "Features" },
    { href: "#how", label: "How it works" },
    { href: "#stack", label: "Tech stack" },
    { href: "#security", label: "Security" },
  ];

  return (
    <div className="min-h-screen">
      {/* Navbar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-navy-950/70 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-8 md:flex" aria-label="Sections">
            {links.map((l) => (
              <a key={l.href} href={l.href} className="text-sm text-slate-400 transition hover:text-white">
                {l.label}
              </a>
            ))}
          </nav>
          <div className="hidden items-center gap-3 md:flex">
            {user ? (
              <Link to="/dashboard"><Button size="sm">Open dashboard</Button></Link>
            ) : (
              <>
                <Link to="/login"><Button variant="ghost" size="sm">Sign in</Button></Link>
                <Link to="/register"><Button size="sm">Get Started</Button></Link>
              </>
            )}
          </div>
          <button className="rounded-lg p-2 text-slate-300 hover:bg-white/10 md:hidden" onClick={() => setMenu((m) => !m)} aria-label="Toggle menu">
            {menu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
        {menu && (
          <div className="space-y-1 border-t border-white/10 px-4 pb-4 pt-2 md:hidden">
            {links.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setMenu(false)} className="block rounded-lg px-3 py-2 text-slate-300 hover:bg-white/10">
                {l.label}
              </a>
            ))}
            <div className="flex gap-2 pt-2">
              <Link to="/login" className="flex-1"><Button variant="glass" className="w-full">Sign in</Button></Link>
              <Link to="/register" className="flex-1"><Button className="w-full">Get Started</Button></Link>
            </div>
          </div>
        )}
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute left-1/2 top-0 h-96 w-[48rem] -translate-x-1/2 rounded-full bg-brand-600/20 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-16 sm:px-6 lg:grid-cols-2 lg:pt-24">
          <motion.div initial="hidden" animate="show" variants={fade} transition={{ duration: 0.6 }}>
            <span className="glass inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium text-brand-200">
              <ShieldCheck className="h-3.5 w-3.5" /> Encrypt It. Hide It. Protect It.
            </span>
            <h1 className="mt-6 text-4xl font-bold leading-[1.1] text-white sm:text-5xl lg:text-6xl">
              Your Secrets Deserve <span className="gradient-text">Better Protection.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-slate-400">
              Encrypt confidential messages, hide information inside images and protect your digital communication with CipherVault.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link to={user ? "/dashboard" : "/register"}>
                <Button size="lg" icon={<ArrowRight className="h-5 w-5" />} className="flex-row-reverse">Get Started</Button>
              </Link>
              <a href="#features"><Button size="lg" variant="glass">Explore Features</Button></a>
            </div>
          </motion.div>

          {/* Illustrative panel (decorative; shows the data format idea, not real data) */}
          <motion.div initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.7, delay: 0.15 }} className="relative animate-float">
            <div className="glass rounded-3xl p-5 shadow-glow">
              <div className="mb-4 flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full bg-rose-400/80" />
                <span className="h-3 w-3 rounded-full bg-amber-400/80" />
                <span className="h-3 w-3 rounded-full bg-emerald-400/80" />
                <span className="ml-3 text-xs text-slate-500">illustration</span>
              </div>
              <div className="space-y-3 font-mono text-xs">
                <div className="rounded-xl bg-navy-950/60 p-3.5">
                  <p className="mb-1 text-[10px] uppercase tracking-wider text-slate-500">Plaintext</p>
                  <p className="text-slate-200">Meet at the usual place at noon.</p>
                </div>
                <div className="flex items-center justify-center gap-2 text-brand-300">
                  <Lock className="h-4 w-4" /> AES-256-GCM · Argon2id
                </div>
                <div className="rounded-xl bg-navy-950/60 p-3.5">
                  <p className="mb-1 text-[10px] uppercase tracking-wider text-slate-500">Ciphertext (format example)</p>
                  <p className="break-all text-brand-200">cv1.&lt;salt&gt;.&lt;nonce&gt;.&lt;ciphertext+tag&gt;</p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-20 py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionTitle eyebrow="Key features" title="Four security tools. One platform." text="Everything you need to protect information at rest, in transit and inside images." />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f, i) => (
              <motion.div
                key={f.title}
                initial="hidden"
                whileInView="show"
                viewport={{ once: true, margin: "-60px" }}
                variants={fade}
                transition={{ delay: i * 0.07 }}
                className="card-light group p-6 transition hover:-translate-y-1 hover:shadow-glow"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-indigo-600 text-white">
                  <f.icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-lg font-semibold text-navy-900">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.text}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="scroll-mt-20 border-y border-white/5 bg-navy-900/40 py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionTitle eyebrow="How it works" title="From plaintext to protected in four steps" />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <motion.div key={s.title} initial="hidden" whileInView="show" viewport={{ once: true }} variants={fade} transition={{ delay: i * 0.08 }} className="glass rounded-2xl p-6">
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500/20 text-brand-300">
                    <s.icon className="h-5 w-5" />
                  </span>
                  <span className="font-display text-3xl font-bold text-white/10">0{i + 1}</span>
                </div>
                <h3 className="mt-4 font-semibold text-white">{s.title}</h3>
                <p className="mt-1.5 text-sm text-slate-400">{s.text}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Tech stack */}
      <section id="stack" className="scroll-mt-20 py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionTitle eyebrow="Technology stack" title="Built with a modern, production-ready stack" />
          <div className="grid gap-5 sm:grid-cols-2">
            {stack.map((g) => (
              <div key={g.group} className="glass rounded-2xl p-6">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-brand-300">{g.group}</h3>
                <div className="mt-4 flex flex-wrap gap-2">
                  {g.items.map((it) => (
                    <span key={it} className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-slate-200">{it}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Security highlights */}
      <section id="security" className="scroll-mt-20 border-t border-white/5 bg-navy-900/40 py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionTitle
            eyebrow="Security highlights"
            title="Standard algorithms. No homemade crypto."
            text="CipherVault relies on well-reviewed primitives. Steganography hides the existence of data but is not a substitute for encryption — which is why messages are encrypted before they are embedded."
          />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {highlights.map((h) => (
              <div key={h.title} className="flex gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-500/20 text-brand-300">
                  <h.icon className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="font-semibold text-white">{h.title}</h3>
                  <p className="mt-1 text-sm text-slate-400">{h.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-700 to-indigo-700 p-10 text-center shadow-glow sm:p-14">
            <h2 className="text-3xl font-bold text-white sm:text-4xl">Ready to protect what matters?</h2>
            <p className="mx-auto mt-3 max-w-lg text-brand-100">Create a free account and start encrypting in under a minute.</p>
            <Link to={user ? "/dashboard" : "/register"} className="mt-8 inline-block">
              <Button size="lg" variant="secondary">Get Started</Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6">
          <Logo />
          <p className="text-sm text-slate-500">Encrypt It. Hide It. Protect It.</p>
          <p className="text-xs text-slate-600">© {new Date().getFullYear()} CipherVault. A portfolio project.</p>
        </div>
      </footer>
    </div>
  );
}
