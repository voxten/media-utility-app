// Minimalist 1.7px-stroke SVG icons for the Dual-Rail shell and Home Bento cards.

import type { ReactNode } from "react";

export interface DesignIconProps {
  size?: number;
  className?: string;
}

function Svg({ size = 16, className, children }: DesignIconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function HomeIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
    </Svg>
  );
}

export function DownloadIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <path d="M12 4v11m0 0-4-4m4 4 4-4" />
      <path d="M4 17v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2" />
    </Svg>
  );
}

export function VideoIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <rect x="3" y="5" width="13" height="14" rx="2.5" />
      <path d="m16 10 5-3v10l-5-3z" />
    </Svg>
  );
}

export function ImageIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <rect x="3" y="4" width="18" height="16" rx="2.5" />
      <circle cx="9" cy="10" r="1.8" />
      <path d="m21 16-5-5-6 6-2-2-5 5" />
    </Svg>
  );
}

export function MicIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3M8.5 21h7" />
    </Svg>
  );
}

export function FileTextIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5M9 13h6M9 17h4" />
    </Svg>
  );
}

export function LayersIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <path d="m12 3 9 5-9 5-9-5 9-5z" />
      <path d="m3 12 9 5 9-5" />
      <path d="m3 16 9 5 9-5" />
    </Svg>
  );
}

export function SettingsIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3h.1a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z" />
    </Svg>
  );
}

export function SearchIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.8-3.8" />
    </Svg>
  );
}

export function LinkIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <path d="M10 13a4.5 4.5 0 0 0 6.4 0l2.6-2.6a4.5 4.5 0 0 0-6.4-6.4L11 5.5" />
      <path d="M14 11a4.5 4.5 0 0 0-6.4 0L5 13.6A4.5 4.5 0 1 0 11.4 20L13 18.5" />
    </Svg>
  );
}

export function ArrowRightIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <path d="M5 12h14m0 0-5-5m5 5-5 5" />
    </Svg>
  );
}

export function JobsListIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />
    </Svg>
  );
}

export function PanelLeftIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <rect x="3" y="4" width="18" height="16" rx="2.5" />
      <path d="M9 4v16" />
    </Svg>
  );
}

export function PaletteIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <path d="M12 3a9 9 0 0 0 0 18h1.5a2 2 0 0 0 1.4-3.4l-.3-.3a2 2 0 0 1 1.4-3.4H18a3 3 0 0 0 3-3A8 8 0 0 0 12 3z" />
      <circle cx="8" cy="10.5" r="1" />
      <circle cx="11.5" cy="7.5" r="1" />
      <circle cx="15.5" cy="9" r="1" />
      <circle cx="7.5" cy="14.5" r="1" />
    </Svg>
  );
}

export function FolderIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    </Svg>
  );
}

export function CpuIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <rect x="6" y="6" width="12" height="12" rx="2" />
      <rect x="9.5" y="9.5" width="5" height="5" rx="1" />
      <path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3" />
    </Svg>
  );
}

export function PackageIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z" />
      <path d="M12 12 20 7.5M12 12v9M12 12 4 7.5" />
    </Svg>
  );
}

export function RefreshIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <path d="M20 12a8 8 0 1 1-2.3-5.6L20 8.5" />
      <path d="M20 4v4.5h-4.5" />
    </Svg>
  );
}

export function InfoIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 7.5h.01" />
    </Svg>
  );
}

export function ChevronRightIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <path d="m9 6 6 6-6 6" />
    </Svg>
  );
}

export function PlayIcon({ size = 14, className }: DesignIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M7 5.2a1 1 0 0 1 1.52-.85l10.6 6.8a1 1 0 0 1 0 1.7l-10.6 6.8A1 1 0 0 1 7 18.8z" />
    </svg>
  );
}

export function PauseIcon({ size = 14, className }: DesignIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <rect x="6" y="4.5" width="4.5" height="15" rx="1.4" />
      <rect x="13.5" y="4.5" width="4.5" height="15" rx="1.4" />
    </svg>
  );
}

export function PlusIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <path d="M12 5v14M5 12h14" />
    </Svg>
  );
}

export function TrashIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <path d="M4 7h16M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7" />
      <path d="M6.5 7 7.5 19a2 2 0 0 0 2 1.8h5a2 2 0 0 0 2-1.8L17.5 7" />
    </Svg>
  );
}

export function CheckIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </Svg>
  );
}

export function XIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <path d="M6 6l12 12M18 6 6 18" />
    </Svg>
  );
}

export function VolumeOffIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <path d="M11 5 6.5 9H3v6h3.5l4.5 4z" />
      <path d="m21 9-6 6M15 9l6 6" />
    </Svg>
  );
}

export function MinimizeIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <path d="M4 14h6v6M20 10h-6V4M14 10l6-6M10 14l-6 6" />
    </Svg>
  );
}

export function ClipboardIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <rect x="8" y="3" width="8" height="4" rx="1" />
      <path d="M8 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
    </Svg>
  );
}

export function ClockIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </Svg>
  );
}

export function GripIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <circle cx="9" cy="6" r="1" fill="currentColor" />
      <circle cx="15" cy="6" r="1" fill="currentColor" />
      <circle cx="9" cy="12" r="1" fill="currentColor" />
      <circle cx="15" cy="12" r="1" fill="currentColor" />
      <circle cx="9" cy="18" r="1" fill="currentColor" />
      <circle cx="15" cy="18" r="1" fill="currentColor" />
    </Svg>
  );
}

export function SparklesIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
    </Svg>
  );
}

export function ChevronsUpDownIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <path d="m8 9 4-4 4 4" />
      <path d="m8 15 4 4 4-4" />
    </Svg>
  );
}

export function ScissorsIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <circle cx="6" cy="6" r="2.5" />
      <circle cx="6" cy="18" r="2.5" />
      <path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12" />
    </Svg>
  );
}

export function SubtitlesIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="M7 11h4M13 11h4M7 15h6M15 15h2" />
    </Svg>
  );
}

export function CropIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <path d="M6.5 2.5v13a2 2 0 0 0 2 2h13" />
      <path d="M17.5 21.5v-13a2 2 0 0 0-2-2h-13" />
    </Svg>
  );
}

export function RotateLeftIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <path d="M4 12a8 8 0 1 0 2.3-5.6L4 8.5" />
      <path d="M4 4v4.5h4.5" />
    </Svg>
  );
}

export function RotateRightIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <path d="M20 12a8 8 0 1 1-2.3-5.6L20 8.5" />
      <path d="M20 4v4.5h-4.5" />
    </Svg>
  );
}

export function FlipHorizontalIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <path d="M8.5 6v12H2.5z" />
      <path d="M15.5 6v12h6z" />
      <path d="M12 3v2M12 9v2M12 15v2M12 20v1" />
    </Svg>
  );
}

export function FlipVerticalIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <path d="M6 8.5h12v-6z" />
      <path d="M6 15.5h12v6z" />
      <path d="M3 12h2M9 12h2M15 12h2M20 12h1" />
    </Svg>
  );
}

export function UnlinkIcon(props: DesignIconProps) {
  return (
    <Svg {...props}>
      <path d="M10 13a4.5 4.5 0 0 0 6.4 0l2.6-2.6a4.5 4.5 0 0 0-6.4-6.4L11 5.5" />
      <path d="M14 11a4.5 4.5 0 0 0-6.4 0L5 13.6A4.5 4.5 0 1 0 11.4 20L13 18.5" />
      <path d="M4 4l16 16" />
    </Svg>
  );
}
