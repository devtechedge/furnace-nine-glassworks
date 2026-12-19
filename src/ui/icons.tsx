import type { ReactNode, SVGProps } from "react";

export type IconName =
  | "flame"
  | "block"
  | "jacks"
  | "shears"
  | "paddle"
  | "marver"
  | "camera"
  | "sound"
  | "mute"
  | "pause"
  | "play"
  | "help"
  | "gallery"
  | "reset"
  | "close"
  | "download"
  | "upload"
  | "share"
  | "trash"
  | "check"
  | "chevronUp"
  | "chevronDown"
  | "spark"
  | "info"
  | "shelf"
  | "gauge"
  | "sun"
  | "moon";

const PATHS: Record<IconName, ReactNode> = {
  flame: (
    <path d="M12 3c.6 3-1.6 4.4-2.8 6.2C8 11 7.4 12.6 7.8 14.4 8.5 17.4 10.8 19 12 19c2.6 0 4.6-2 4.6-4.7 0-2.2-1.3-3.7-2.3-5-.3 1.2-.9 2-1.8 2.5.7-3-.3-6.2-.5-8.8Z" />
  ),
  block: (
    <>
      <path d="M5 8h14l-1.6 8.2a2 2 0 0 1-2 1.6H8.6a2 2 0 0 1-2-1.6L5 8Z" />
      <path d="M8 8c0-2 1.8-3.5 4-3.5S16 6 16 8" />
    </>
  ),
  jacks: (
    <>
      <path d="M7 4c-2.4 2.2-3.4 5-3.4 8s1 5.8 3.4 8" />
      <path d="M17 4c2.4 2.2 3.4 5 3.4 8s-1 5.8-3.4 8" />
      <path d="M7 12h10" />
    </>
  ),
  shears: (
    <>
      <circle cx="6.2" cy="17.6" r="2.4" />
      <circle cx="17.8" cy="17.6" r="2.4" />
      <path d="M8 16 18 4M16 16 6 4" />
      <circle cx="12" cy="10.6" r="0.9" />
    </>
  ),
  paddle: (
    <>
      <path d="M13.5 3.5h4.5a1.5 1.5 0 0 1 1.5 1.5v5.5a1.5 1.5 0 0 1-1.5 1.5h-4.5" />
      <path d="M9 8h4.5v8.5H9z" />
      <path d="M11.2 16.5V21" />
    </>
  ),
  marver: (
    <>
      <path d="M3.5 10.5 12 6l8.5 4.5v3L12 18l-8.5-4.5v-3Z" />
      <path d="M3.5 13.5 12 18l8.5-4.5" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8.2a1.7 1.7 0 0 1 1.7-1.7h2l1.2-1.8h6.2l1.2 1.8h2A1.7 1.7 0 0 1 20 8.2v9a1.7 1.7 0 0 1-1.7 1.8H5.7A1.7 1.7 0 0 1 4 17.2v-9Z" />
      <circle cx="12" cy="12.6" r="3.3" />
    </>
  ),
  sound: (
    <>
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4v-5Z" />
      <path d="M15.5 9a4.4 4.4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />
    </>
  ),
  mute: (
    <>
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4v-5Z" />
      <path d="m16 9.5 4.5 5M20.5 9.5l-4.5 5" />
    </>
  ),
  pause: (
    <>
      <rect x="6.5" y="5" width="3.8" height="14" rx="1" />
      <rect x="13.7" y="5" width="3.8" height="14" rx="1" />
    </>
  ),
  play: <path d="M7.5 5.2v13.6L19 12 7.5 5.2Z" />,
  help: (
    <>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M9.4 9.6a2.7 2.7 0 1 1 4.3 2.2c-.9.7-1.7 1.2-1.7 2.6" />
      <circle cx="12" cy="17.3" r="0.5" />
    </>
  ),
  gallery: (
    <>
      <rect x="4" y="4" width="6.6" height="6.6" rx="1.2" />
      <rect x="13.4" y="4" width="6.6" height="6.6" rx="1.2" />
      <rect x="4" y="13.4" width="6.6" height="6.6" rx="1.2" />
      <rect x="13.4" y="13.4" width="6.6" height="6.6" rx="1.2" />
    </>
  ),
  reset: (
    <>
      <path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5" />
      <path d="M4 4.5v4.2h4.2" />
    </>
  ),
  close: <path d="m6 6 12 12M18 6 6 18" />,
  download: (
    <>
      <path d="M12 4v11M7.5 10.8 12 15.3l4.5-4.5" />
      <path d="M4.5 19.5h15" />
    </>
  ),
  upload: (
    <>
      <path d="M12 15.5v-11M7.5 8.8 12 4.3l4.5 4.5" />
      <path d="M4.5 19.5h15" />
    </>
  ),
  share: (
    <>
      <circle cx="6" cy="12" r="2.2" />
      <circle cx="17.5" cy="6" r="2.2" />
      <circle cx="17.5" cy="18" r="2.2" />
      <path d="m8 11 7.5-4M8 13l7.5 4" />
    </>
  ),
  trash: (
    <>
      <path d="M5 7h14M9.5 7V4.8h5V7M7 7l.9 12.2h8.2L17 7" />
      <path d="M10.2 10.5v5.5M13.8 10.5v5.5" />
    </>
  ),
  check: <path d="m5 12.5 4.6 4.6L19 7.4" />,
  chevronUp: <path d="m6 14.5 6-6 6 6" />,
  chevronDown: <path d="m6 9.5 6 6 6-6" />,
  spark: (
    <>
      <path d="M12 3.5 13.9 9l5.6 1.9-5.6 1.9L12 18.4l-1.9-5.6L4.5 10.9 10.1 9 12 3.5Z" />
      <path d="M18.5 16.5 19.2 18.6 21.2 19.3 19.2 20 18.5 22 17.9 20 15.8 19.3 17.9 18.6 18.5 16.5Z" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M12 11v5.4" />
      <circle cx="12" cy="8" r="0.5" />
    </>
  ),
  shelf: (
    <>
      <path d="M4 5.5h16M4 12h16M4 18.5h16" />
      <path d="M7 5.5V9M11 5.5v3M15.5 12v3M9.5 18.5v-3M16.5 5.5V9" />
    </>
  ),
  gauge: (
    <>
      <path d="M4.5 15.5a8 8 0 1 1 15 0" />
      <path d="m12 14 3.6-4.2" />
      <circle cx="12" cy="14.4" r="1.2" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.8v2.2M12 19v2.2M2.8 12H5M19 12h2.2M5.5 5.5l1.6 1.6M16.9 16.9l1.6 1.6M18.5 5.5l-1.6 1.6M7.1 16.9l-1.6 1.6" />
    </>
  ),
  moon: <path d="M20 14.2A8.2 8.2 0 0 1 9.8 4a8.4 8.4 0 1 0 10.2 10.2Z" />,
};

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, "name"> {
  name: IconName;
  size?: number;
}

export function Icon({ name, size = 18, ...rest }: IconProps) {
  const filled = name === "play";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={1.55}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {PATHS[name]}
    </svg>
  );
}

export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="bm-flame" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd27a" />
          <stop offset="0.55" stopColor="#ff8a3a" />
          <stop offset="1" stopColor="#c8411a" />
        </linearGradient>
      </defs>
      <circle cx="20" cy="20" r="18.5" fill="#140e0a" stroke="#c98a3c" strokeWidth="1.3" />
      <path
        d="M20 6.5c1.3 5.1-2.6 7.4-4.6 10.4-1.9 2.9-2.8 5.6-1.7 8.6 1.3 3.6 4.2 5.6 6.3 5.6 4.3 0 7.6-3.4 7.6-7.7 0-3.7-2.1-6.1-3.8-8.3-.5 2-1.5 3.3-3 4.2 1.2-4.3-.2-9.2-.8-12.8Z"
        fill="url(#bm-flame)"
      />
      <path d="M20 20.5c.6 1.9-.8 2.9-1.3 4.3-.5 1.4.3 2.6 1.3 2.6 1.5 0 2.6-1.2 2.6-2.8 0-1.4-.9-2.3-1.6-3.1-.2.7-.5 1.1-1 1.5.4-1.3.3-2.1 0-2.5Z" fill="#fff1c9" opacity="0.85" />
    </svg>
  );
}
