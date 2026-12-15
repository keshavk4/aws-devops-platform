import { ConflictError, UrlPolicyError } from "./errors.js";
import { newSlug } from "./domain/slug.js";
import { assertPublicHttpUrl } from "./domain/url-policy.js";
import type { LinkRecord, LinkStore } from "./store/types.js";

const SLUG_ATTEMPTS = 5;

export class LinkService {
  constructor(
    private readonly store: LinkStore,
    private readonly options: { slugLength: number; slug?: () => string },
  ) {}

  async create(rawUrl: string, expiresInSeconds?: number): Promise<LinkRecord> {
    const targetUrl = assertPublicHttpUrl(rawUrl);
    const expiresAt =
      expiresInSeconds === undefined ? null : new Date(Date.now() + expiresInSeconds * 1000);

    for (let attempt = 0; attempt < SLUG_ATTEMPTS; attempt += 1) {
      const code = this.options.slug ? this.options.slug() : newSlug(this.options.slugLength);
      try {
        return await this.store.create({ code, targetUrl, expiresAt });
      } catch (error) {
        if (error instanceof ConflictError) continue;
        throw error;
      }
    }
    throw new Error("Could not allocate a link code.");
  }
}

export function isExpired(record: LinkRecord, now = Date.now()): boolean {
  return record.expiresAt !== null && record.expiresAt.getTime() <= now;
}

export { UrlPolicyError };
