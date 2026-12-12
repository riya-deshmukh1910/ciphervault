/** Original SVG illustrations used across the UI (no external images needed). */

export function ShieldLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden>
      <defs>
        <linearGradient id="sl-g" x1="12" y1="4" x2="52" y2="60" gradientUnits="userSpaceOnUse">
          <stop stopColor="#a78bfa" />
          <stop offset="1" stopColor="#4f46e5" />
        </linearGradient>
      </defs>
      <path d="M32 3 8 12v18c0 14.5 9.8 25.4 24 31 14.2-5.6 24-16.5 24-31V12L32 3Z" fill="url(#sl-g)" stroke="#c4b5fd" strokeWidth="2" strokeLinejoin="round" />
      <path d="M32 9 13 16v14c0 11.6 7.7 20.4 19 25.2C43.3 50.4 51 41.6 51 30V16L32 9Z" fill="#1e1b4b" fillOpacity=".55" />
      <path d="M26 29v-4a6 6 0 0 1 12 0v4" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
      <rect x="22" y="29" width="20" height="15" rx="3.5" fill="#fff" />
      <circle cx="32" cy="35.5" r="2.4" fill="#4f46e5" />
      <rect x="31" y="36" width="2" height="5" rx="1" fill="#4f46e5" />
    </svg>
  );
}

/** Large glowing shield + padlock for the dashboard hero. */
export function ShieldHero({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 320 320" className={className} fill="none" aria-hidden>
      <defs>
        <radialGradient id="sh-glow" cx="50%" cy="50%" r="50%">
          <stop stopColor="#6d5cff" stopOpacity=".55" />
          <stop offset="1" stopColor="#6d5cff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="sh-body" x1="60" y1="20" x2="260" y2="300" gradientUnits="userSpaceOnUse">
          <stop stopColor="#7c5cff" />
          <stop offset=".55" stopColor="#3b2fb8" />
          <stop offset="1" stopColor="#1a1459" />
        </linearGradient>
        <linearGradient id="sh-inner" x1="100" y1="50" x2="220" y2="270" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4f46e5" stopOpacity=".9" />
          <stop offset="1" stopColor="#0f0b3d" stopOpacity=".9" />
        </linearGradient>
        <linearGradient id="sh-rim" x1="50" y1="30" x2="270" y2="290" gradientUnits="userSpaceOnUse">
          <stop stopColor="#7dd3fc" />
          <stop offset="1" stopColor="#a78bfa" />
        </linearGradient>
        <linearGradient id="sh-lock" x1="125" y1="130" x2="195" y2="205" gradientUnits="userSpaceOnUse">
          <stop stopColor="#e0f2fe" />
          <stop offset="1" stopColor="#60a5fa" />
        </linearGradient>
        <linearGradient id="sh-ring" x1="20" y1="0" x2="300" y2="0" gradientUnits="userSpaceOnUse">
          <stop stopColor="#38bdf8" stopOpacity="0" />
          <stop offset=".5" stopColor="#a78bfa" />
          <stop offset="1" stopColor="#38bdf8" stopOpacity="0" />
        </linearGradient>
      </defs>
      <circle cx="160" cy="165" r="150" fill="url(#sh-glow)" />
      <ellipse cx="160" cy="205" rx="145" ry="38" stroke="url(#sh-ring)" strokeWidth="3" transform="rotate(-16 160 205)" opacity=".7" />
      <path d="M160 22 52 62v88c0 74 48 124 108 150 60-26 108-76 108-150V62L160 22Z" fill="url(#sh-body)" stroke="url(#sh-rim)" strokeWidth="4" strokeLinejoin="round" />
      <path d="M160 46 72 78v72c0 59 38 100 88 122 50-22 88-63 88-122V78L160 46Z" fill="url(#sh-inner)" stroke="#93c5fd" strokeOpacity=".35" strokeWidth="2" />
      <path d="M138 142v-20a22 22 0 0 1 44 0v20" stroke="#dbeafe" strokeWidth="12" strokeLinecap="round" />
      <rect x="122" y="138" width="76" height="62" rx="14" fill="url(#sh-lock)" />
      <circle cx="160" cy="166" r="8.5" fill="#1e3a8a" />
      <rect x="157" y="170" width="6" height="18" rx="3" fill="#1e3a8a" />
      <path d="M25 215a145 38 0 0 0 270-24" stroke="url(#sh-ring)" strokeWidth="3" opacity=".9" />
      <g fill="#bae6fd">
        <circle cx="48" cy="96" r="2.5" />
        <circle cx="285" cy="130" r="2" />
        <circle cx="262" cy="52" r="3" />
        <circle cx="86" cy="250" r="2" />
      </g>
    </svg>
  );
}

/** Layered plates with a padlock for the promo card. */
export function LockStack({ className }: { className?: string }) {
  const plate = (y: number, top: string, left: string, right: string) => (
    <g key={y}>
      <polygon points={`50,${y + 55} 160,${y + 110} 160,${y + 132} 50,${y + 77}`} fill={left} />
      <polygon points={`270,${y + 55} 160,${y + 110} 160,${y + 132} 270,${y + 77}`} fill={right} />
      <polygon points={`160,${y} 270,${y + 55} 160,${y + 110} 50,${y + 55}`} fill={top} stroke="#a5b4fc" strokeOpacity=".5" />
    </g>
  );
  return (
    <svg viewBox="0 0 320 260" className={className} fill="none" aria-hidden>
      <defs>
        <linearGradient id="ls-lock" x1="140" y1="60" x2="180" y2="120" gradientUnits="userSpaceOnUse">
          <stop stopColor="#bae6fd" />
          <stop offset="1" stopColor="#3b82f6" />
        </linearGradient>
        <radialGradient id="ls-glow" cx="50%" cy="50%" r="50%">
          <stop stopColor="#38bdf8" stopOpacity=".45" />
          <stop offset="1" stopColor="#38bdf8" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="160" cy="130" rx="150" ry="110" fill="url(#ls-glow)" />
      {plate(120, "#3730a3", "#1e1b4b", "#312e81")}
      {plate(84, "#4f46e5", "#312e81", "#3730a3")}
      {plate(48, "#7c6cf5", "#4338ca", "#4f46e5")}
      <path d="M147 82v-8a13 13 0 0 1 26 0v8" stroke="#dbeafe" strokeWidth="7" strokeLinecap="round" />
      <rect x="138" y="80" width="44" height="34" rx="8" fill="url(#ls-lock)" />
      <circle cx="160" cy="95" r="5" fill="#1e3a8a" />
      <rect x="158" y="98" width="4" height="10" rx="2" fill="#1e3a8a" />
    </svg>
  );
}

/** Soft translucent leaves for the top-right corner of light pages. */
export function LeafDecor({ className }: { className?: string }) {
  const leaf = "M0 0C34-38 96-38 124 0 96 38 34 38 0 0Z";
  return (
    <svg viewBox="0 0 280 220" className={className} fill="none" aria-hidden>
      <defs>
        <linearGradient id="lf-a" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#a78bfa" stopOpacity=".55" />
          <stop offset="1" stopColor="#6d28d9" stopOpacity=".25" />
        </linearGradient>
      </defs>
      <g fill="url(#lf-a)">
        <path d={leaf} transform="translate(270 20) rotate(150)" />
        <path d={leaf} transform="translate(280 60) rotate(120) scale(.8)" />
        <path d={leaf} transform="translate(250 -5) rotate(185) scale(.7)" />
        <path d={leaf} transform="translate(285 110) rotate(100) scale(.6)" opacity=".7" />
      </g>
    </svg>
  );
}
