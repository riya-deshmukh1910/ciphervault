// Shared TypeScript types. These describe the API contract the Phase 2+ backend must follow.

export interface User {
  id: string;
  email: string;
  username: string;
  created_at?: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user?: User;
}

export type OperationType =
  | "text_encrypt"
  | "text_decrypt"
  | "image_encode"
  | "image_extract"
  | "image_encrypt"
  | "image_decrypt"
  | "link_create"
  | "security_scan";

export type ActivityStatus = "success" | "failed";

export interface ActivityItem {
  id: string;
  operation: OperationType;
  status: ActivityStatus;
  file_name?: string | null;
  details?: string | null;
  created_at: string;
}

export interface DashboardStats {
  total_messages_encrypted: number;
  total_images_processed: number;
  total_links_generated: number;
  total_security_scans: number;
  recent_activities: ActivityItem[];
  overview: {
    text_encrypt: number;
    text_decrypt: number;
    image_encode: number;
    image_extract: number;
    image_encrypt: number;
    image_decrypt: number;
    links_created: number;
    links_active: number;
    scans_total: number;
    scans_flagged: number;
  };
  daily_activity: { date: string; count: number }[];
}

export type HistoryCategory = "text" | "image" | "sharing" | "analysis";

export interface HistoryFilters {
  q?: string;
  category?: HistoryCategory | "";
  status?: ActivityStatus | "";
}

export type ExpiryOption = "1h" | "24h" | "7d";

export interface SharedLink {
  id: string;
  token: string;
  file_name: string;
  expires_at: string;
  one_time: boolean;
  max_access: number | null;
  password_protected: boolean;
  created_at?: string;
}

export type Severity = "info" | "low" | "medium" | "high";

export interface ScanIndicator {
  name: string;
  severity: Severity;
  description: string;
}

export interface ScanReport {
  file_name: string;
  format: string;
  size_bytes: number;
  width: number;
  height: number;
  mode?: string;
  sha256: string;
  metadata: Record<string, string>;
  integrity: {
    status: "verified" | "mismatch" | "no_reference";
    trusted_hash?: string | null;
  };
  lsb_analysis?: { channel: string; ones_ratio: number; chi_square_p_value: number }[];
  indicators: ScanIndicator[];
  verdict: "no_indicators" | "possible_hidden_data";
  summary: string;
  created_at?: string;
}

export interface BlobResult {
  blob: Blob;
  fileName: string | null;
}
