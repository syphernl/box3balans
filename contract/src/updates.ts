/** Which version is running, and the opt-in check for a newer release (/api/version, /api/updates). */

/** The running build and where its source is (GET /api/version, signed in). */
export interface VersionInfo {
  version: string;
  /** The repository's address. */
  source: string;
}

/**
 * The update check (GET /api/updates; changing it or checking now answers the same): off unless
 * turned on, as it asks GitHub.
 */
export interface UpdateStatus {
  enabled: boolean;
  /** The running version. */
  current: string;
  /** When it last asked (ISO 8601). */
  checkedAt?: string;
  /** The latest release on GitHub; its url is always a GitHub page. */
  latest?: { version: string; name: string; url: string; publishedAt: string };
  /** True when the latest release is newer than this build; null when this build has no version number. */
  newer?: boolean | null;
  /** Why the last check failed. */
  error?: string;
}

// What the requests carry. The server checks it with zod; a type test keeps the schema and the type
// here equal (server/test/contract.test.ts).

/** Turning the update check on or off (PUT /api/updates); turning it on checks right away. */
export interface UpdateCheckBody {
  enabled: boolean;
}
