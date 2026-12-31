/** Things that need a look (/api/attention): on the Needs attention page and as a badge. */

/** One thing that needs a look. */
export interface Issue {
  /** Stable per kind of issue (and account or asset), so hiding it sticks. */
  key: string;
  /** The badge counts the problems and warnings not hidden; info is only worth a look. */
  severity: "problem" | "warning" | "info";
  title: string;
  detail?: string;
  link?: { to: string; label: string };
  /** Changes when the issue does: a hidden issue comes back then. */
  fingerprint: string;
  /** Whether it can be hidden: a problem mostly can't. */
  dismissible: boolean;
  /** Hidden, and not changed since. */
  dismissed: boolean;
}

// What the requests carry. The server checks it with zod; a type test keeps the schema and the type
// here equal (server/test/contract.test.ts).

/** Hiding an issue until it changes (POST /api/attention/dismiss): its key and current fingerprint. */
export interface IssueDismissBody {
  key: string;
  fingerprint: string;
}
