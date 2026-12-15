export class ConflictError extends Error {
  constructor() {
    super("link code already exists");
    this.name = "ConflictError";
  }
}

export class UrlPolicyError extends Error {
  constructor(
    readonly reason:
      | "invalid_url"
      | "unsupported_scheme"
      | "embedded_credentials"
      | "blocked_host"
      | "non_public_ip",
    message: string,
  ) {
    super(message);
    this.name = "UrlPolicyError";
  }
}
