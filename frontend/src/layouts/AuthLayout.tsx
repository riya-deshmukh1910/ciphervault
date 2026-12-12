import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Fingerprint, KeyRound, Layers } from "lucide-react";
import { Logo } from "@/components/ui/Brand";

const points = [
  { icon: KeyRound, text: "AES-256-GCM encryption with Argon2id key derivation" },
  { icon: Layers, text: "Hide encrypted messages inside PNG images" },
  { icon: Fingerprint, text: "Analyze images and verify integrity with SHA-256" },
];

/** Split-screen layout shared by the login and registration pages. */
export default function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-white/10 bg-gradient-to-br from-brand-900/60 via-navy-800 to-navy-950 p-12 lg:flex">
        <div className="pointer-events-none absolute -right-24 top-1/3 h-80 w-80 rounded-full bg-brand-600/30 blur-3xl" />
        <Logo />
        <div className="relative">
          <h2 className="text-4xl font-bold leading-tight text-white">
            Encrypt It. <span className="gradient-text">Hide It.</span> Protect It.
          </h2>
          <ul className="mt-8 space-y-4">
            {points.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-slate-300">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-brand-300">
                  <Icon className="h-4 w-4" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-slate-500">Built with real cryptography — never custom algorithms.</p>
      </div>

      <div className="flex flex-col justify-center px-4 py-10 sm:px-10">
        <div className="mb-8 lg:hidden">
          <Logo />
        </div>
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mx-auto w-full max-w-md">
          <h1 className="text-3xl font-bold text-white">{title}</h1>
          <p className="mt-2 text-slate-400">{subtitle}</p>
          <div className="card-light mt-8 p-6 sm:p-8">{children}</div>
          <div className="mt-6 text-center text-sm text-slate-400">{footer}</div>
          <p className="mt-6 text-center text-xs text-slate-600">
            <Link to="/" className="hover:text-slate-400">← Back to home</Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
