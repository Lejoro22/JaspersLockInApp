// Linien-Icons als Inline-SVG (keine externe Icon-Library nötig).
import type { SVGProps } from 'react';

const paths = {
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></>,
  filter: <path d="M4 5h16l-6 7.5V19l-4 1.5v-8z" />,
  eye: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="2.8" /></>,
  eyeOff: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="2.8" /><path d="M4 20 20 4" /></>,
  play: <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none" />,
  pause: <><rect x="7" y="5.5" width="3.2" height="13" rx="1" fill="currentColor" stroke="none" /><rect x="13.8" y="5.5" width="3.2" height="13" rx="1" fill="currentColor" stroke="none" /></>,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  more: <><circle cx="5.5" cy="12" r="1.4" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" /><circle cx="18.5" cy="12" r="1.4" fill="currentColor" stroke="none" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  chevronLeft: <path d="m14.5 6-6 6 6 6" />,
  chevronRight: <path d="m9.5 6 6 6-6 6" />,
  chevronDown: <path d="m6 9.5 6 6 6-6" />,
  chevronUp: <path d="m6 14.5 6-6 6 6" />,
  arrowLeft: <path d="M19 12H5m6-6-6 6 6 6" />,
  arrowUpRight: <path d="M7 17 17 7M8 7h9v9" />,
  toTop: <path d="M6 5h12M12 19V9m-4.5 4.5L12 9l4.5 4.5" />,
  toBottom: <path d="M6 19h12M12 5v10m-4.5-4.5L12 15l4.5-4.5" />,
  repeat: <><path d="M4 11V9.5A3.5 3.5 0 0 1 7.5 6H19l-3-3m4 10v1.5a3.5 3.5 0 0 1-3.5 3.5H5l3 3" /></>,
  calendar: <><rect x="4" y="5.5" width="16" height="14.5" rx="2" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" /></>,
  trash: <path d="M5 7h14M10 7V4.5h4V7m-7.5 0 1 12.5h9L17.5 7M10.5 11v5m3-5v5" />,
  clock: <><circle cx="12" cy="12" r="8" /><path d="M12 7.5V12l3 2" /></>,
  trophy: <path d="M8 4.5h8v5a4 4 0 0 1-8 0zM8 6.5H5a3 3 0 0 0 3 4M16 6.5h3a3 3 0 0 1-3 4M12 13.5V17m-3.5 3.5h7M9.5 20.5 10 17h4l.5 3.5" />,
  sparkle: <path d="M12 3.5c.6 4.4 2.6 6.9 8 8.5-5.4 1.6-7.4 4.1-8 8.5-.6-4.4-2.6-6.9-8-8.5 5.4-1.6 7.4-4.1 8-8.5Z" />,
  rocket: <><path d="M12.5 15.5 8.5 11.5c2-5 5.5-7.5 11-8-0.5 5.5-3 9-8 11Z" /><circle cx="14.5" cy="9.5" r="1.5" /><path d="M8.5 11.5 5 11l2.5-3h4M12.5 15.5l.5 3.5 3-2.5v-4M7 15c-1.5.5-2.5 2-2.5 4.5C7 19.5 8.5 18.5 9 17" /></>,
  run: <><circle cx="14.5" cy="4.8" r="1.8" /><path d="m7 21 3.5-5.5L13 17v4M9 10.5l3-2.5 3 3 3.5 1M12 8l-1.5 7.5M7.5 12l1.5-3" /></>,
  book: <path d="M12 6.5C10 5 7.5 4.5 4 4.5v13c3.5 0 6 .5 8 2m0-13c2-1.5 4.5-2 8-2v13c-3.5 0-6 .5-8 2m0-13v13" />,
  video: <><rect x="3.5" y="6.5" width="12" height="11" rx="2" /><path d="m15.5 10.5 5-3v9l-5-3" /></>,
  target: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.5" fill="currentColor" /></>,
  flame: <path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.6 3-5.6 3.5-9.3 2.4 1.2 3.6 3.2 3.8 5 .9-.6 1.5-1.7 1.6-3 2.5 2.1 4.1 4.7 4.1 7.3 0 3.6-2.6 6.2-6.5 6.2Z" />,
  chat: <path d="M5 18.5V7a2.5 2.5 0 0 1 2.5-2.5h9A2.5 2.5 0 0 1 19 7v6.5a2.5 2.5 0 0 1-2.5 2.5H9z" />,
  settings: <><path d="M10.3 3.5h3.4l.5 2.4a6.8 6.8 0 0 1 1.7 1l2.3-.8 1.7 2.9-1.8 1.6a6.9 6.9 0 0 1 0 2l1.8 1.6-1.7 2.9-2.3-.8a6.8 6.8 0 0 1-1.7 1l-.5 2.4h-3.4l-.5-2.4a6.8 6.8 0 0 1-1.7-1l-2.3.8-1.7-2.9 1.8-1.6a6.9 6.9 0 0 1 0-2L4.1 9l1.7-2.9 2.3.8a6.8 6.8 0 0 1 1.7-1z" /><circle cx="12" cy="12" r="2.6" /></>,
  folder: <path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4.2l2 2.2H19a1.5 1.5 0 0 1 1.5 1.5v8.3A1.5 1.5 0 0 1 19 19.5H5A1.5 1.5 0 0 1 3.5 18z" />,
  mountain: <><path d="M3 19.5 10 9l4 6 2.3-3.2 4.7 7.7z" /><circle cx="10" cy="4.5" r="1.4" fill="currentColor" stroke="none" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></>,
  moon: <path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10Z" />,
  keyboard: <><rect x="2.5" y="6" width="19" height="12" rx="2" /><path d="M6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M7 14.5h10" /></>,
  layout: <><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><path d="M9 4.5v15M14.5 4.5v15" /></>,
  download: <path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19.5h14" />,
  upload: <path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M5 19.5h14" />,
  pencil: <path d="m15 5.5 3.5 3.5M5 19l1-4.5L16 4.5 19.5 8l-10 10z" />,
  undo: <path d="M9 14 4.5 9.5 9 5m-4.5 4.5H15a4.5 4.5 0 0 1 0 9h-3" />,
  grip: <><circle cx="9" cy="7" r="1.2" fill="currentColor" stroke="none" /><circle cx="15" cy="7" r="1.2" fill="currentColor" stroke="none" /><circle cx="9" cy="12" r="1.2" fill="currentColor" stroke="none" /><circle cx="15" cy="12" r="1.2" fill="currentColor" stroke="none" /><circle cx="9" cy="17" r="1.2" fill="currentColor" stroke="none" /><circle cx="15" cy="17" r="1.2" fill="currentColor" stroke="none" /></>,
  focus: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" /></>,
  bold: <path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zm0 7h7a3.5 3.5 0 0 1 0 7H7z" />,
  italic: <path d="M14 5h-4m4 0-4 14m0 0H6m4 0h4M10 5h8" />,
  strike: <path d="M4 12h16M16 7.5C16 6 14.5 5 12 5S8 6.2 8 7.8c0 3.7 8 2.2 8 6.6 0 1.8-1.7 3.1-4 3.1s-4-1-4.4-2.8" />,
  code: <path d="m9 8-4 4 4 4m6-8 4 4-4 4" />,
  link: <path d="M10 14a3.5 3.5 0 0 0 5 0l3-3a3.5 3.5 0 0 0-5-5l-1 1m2 4a3.5 3.5 0 0 0-5 0l-3 3a3.5 3.5 0 0 0 5 5l1-1" />,
  list: <path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" />,
  listOrdered: <path d="M10 6.5h10M10 12h10M10 17.5h10M4 5l1.5-1v5M4 14h3l-3 3.5h3" />,
  checklist: <path d="m4 7 1.5 1.5L8.5 5.5M4 15l1.5 1.5 3-3M11.5 7h8.5M11.5 15h8.5" />,
  quote: <path d="M6 18c2.5-1 3.5-3 3.5-6V7H5v5h4.5M14.5 18c2.5-1 3.5-3 3.5-6V7h-4.5v5H18" />,
  minus: <path d="M5 12h14" />,
  expand: <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />,
  logout: <path d="M14 4.5h4.5a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5H14M10 16.5 14.5 12 10 7.5M14.5 12H4" />,
  heading: <path d="M6 5v14M18 5v14M6 12h12" />,
  music: <><path d="M9 17.5V6l10-2v11.5" /><circle cx="6.5" cy="17.5" r="2.5" /><circle cx="16.5" cy="15.5" r="2.5" /></>,
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, size = 16, strokeWidth = 1.6, ...rest }: { name: IconName; size?: number; strokeWidth?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {paths[name]}
    </svg>
  );
}
