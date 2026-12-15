export interface NewLink {
  code: string;
  targetUrl: string;
  expiresAt: Date | null;
}

export interface LinkRecord {
  code: string;
  targetUrl: string;
  createdAt: Date;
  expiresAt: Date | null;
  clicks: number;
}

export type ClickResult = LinkRecord | "missing" | "expired";

export interface LinkStore {
  create(link: NewLink): Promise<LinkRecord>;
  get(code: string): Promise<LinkRecord | null>;
  incrementClicks(code: string): Promise<ClickResult>;
  delete(code: string): Promise<boolean>;
  ping(): Promise<void>;
  close(): Promise<void>;
}
