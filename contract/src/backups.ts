/** Backups: made on a schedule and by hand, downloaded and restored (/api/backups). */

/** A backup file in the backup folder. */
export interface BackupInfo {
  /**
   * The file's name: box3balans-<date>-<time>, then "-auto", "-manual" or "-prerestore" for how it was
   * made, ".json.gz", and ".enc" when encrypted. Older ones may start with an earlier name of the app.
   */
  name: string;
  sizeBytes: number;
  /** When the file was last written (ISO 8601). */
  createdAt: string;
  encrypted: boolean;
}

/** The backup settings and files (GET /api/backups); making one by hand answers with its BackupInfo. */
export interface BackupList {
  /** The backup folder on the server, and the schedule: every so many hours, keeping so many. */
  dir: string;
  intervalHours: number;
  keep: number;
  encrypted: boolean;
  /** "file": a passphrase Box3balans made; "env": your own BACKUP_PASSPHRASE. */
  passphrase: "file" | "env" | null;
  /** How the latest automatic backups went (ISO 8601 times). */
  status: { lastSuccessAt?: string; lastErrorAt?: string; lastError?: string };
  /** Newest first. */
  backups: BackupInfo[];
}

/** The passphrase new backups are encrypted with (POST /api/backups/passphrase), for your password manager. */
export interface BackupPassphrase {
  passphrase: string;
  source: "file" | "env" | null;
}

/** A backup restored (POST /api/backups/:name/restore): everyone is signed out. */
export interface BackupRestored {
  ok: true;
  restoredFrom: string;
  /** The backup made of the data just before. */
  safetyBackup: string;
  /** Rows restored, by table. */
  counts: Record<string, number>;
}

// What the requests carry. The server checks each with zod; a type test keeps the schema and the type
// here equal (server/test/contract.test.ts).

/** Showing the backup passphrase (POST /api/backups/passphrase) takes your password. */
export interface BackupPassphraseBody {
  password: string;
}

/**
 * Restoring a backup (POST /api/backups/:name/restore): "RESTORE" typed to confirm, your password, a
 * code when two-step verification is on, and the passphrase of a backup made with an earlier one.
 */
export interface BackupRestoreBody {
  confirm: "RESTORE";
  passphrase?: string;
  password?: string;
  code?: string;
}
