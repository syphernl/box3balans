/** Where Box3balans may connect, and what it sent (/api/network). */

/** A place the app may connect to, and why. */
export interface NetworkDestination {
  id: string;
  /** What it's for, what it sends and when, in the app's language. */
  purpose: string;
  sends: string;
  when: string;
  hosts: string[];
}

/** One request the app made or refused. */
export interface NetworkRequest {
  /** When (ISO 8601). */
  at: string;
  method: string;
  host: string;
  /** Path and query, with keys and long values shortened. */
  what: string;
  status?: number;
  error?: string;
  blocked?: boolean;
  /** Why it was refused: not on the list, or its destination is turned off. */
  reason?: "unlisted" | "off";
}

/** The network page's answer (GET /api/network). */
export interface NetworkInfo {
  destinations: NetworkDestination[];
  /** The destinations turned off, and those that can be (the update check has its own switch). */
  off: string[];
  switchable: string[];
  /** When the server started: the recent requests are since then (ISO 8601). */
  since: string;
  /** Requests per host and day, newest first, for the last 30 days with any. */
  daily: { day: string; hosts: Record<string, number> }[];
  /**
   * Newest first: up to 200 of the latest since the server started, and the last 50 refusals of an
   * address not on the list, kept across restarts.
   */
  /** A recent request also says which destinations its host belongs to (their ids). */
  recent: (NetworkRequest & { purposes: string[] })[];
  blocked: NetworkRequest[];
}

/** The destinations turned off, after a change (PUT /api/network/off). */
export interface NetworkOff {
  off: string[];
}

// What the requests carry. The server checks it with zod; a type test keeps the schema and the type
// here equal (server/test/contract.test.ts).

/** Turning destinations off (all of them: offline) or on again; takes effect at once. */
export interface NetworkOffBody {
  /** Ids from the switchable ones, at most 20. */
  off: string[];
}
