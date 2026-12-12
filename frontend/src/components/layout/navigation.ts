import {
  FileLock2,
  History,
  Layers,
  LayoutDashboard,
  ScanSearch,
  Settings,
  Share2,
  Type,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/text-encryption", label: "Text Encryption", icon: Type },
  { to: "/steganography", label: "Image Steganography", icon: Layers },
  { to: "/image-encryption", label: "Image Encryption", icon: FileLock2 },
  { to: "/sharing", label: "Secure Sharing", icon: Share2 },
  { to: "/analyzer", label: "Security Analyzer", icon: ScanSearch },
  { to: "/history", label: "Activity History", icon: History },
  { to: "/settings", label: "Settings", icon: Settings },
];
