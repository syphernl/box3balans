import type {
  AccountKind,
  AccountOwner,
  AssetClass,
  Box3Category,
  Custody,
  MetalName,
  ProviderId,
  TxType,
  YearField,
} from "@box3balans/contract";
import { getLang } from "./i18n";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public issues?: { path: (string | number)[]; message: string }[],
    // The whole error body, for answers like { needsCode: true } at sign-in.
    public data?: Record<string, unknown>,
  ) {
    super(message);
  }
}

let onUnauthorized: () => void = () => {};
export const setUnauthorizedHandler = (fn: () => void) => {
  onUnauthorized = fn;
};

export async function api<T = unknown>(method: string, url: string, body?: unknown): Promise<T> {
  if (__STATIC_DEMO__) return (await import("./staticDemo")).staticApi<T>(method, url, body);
  const res = await fetch(url, {
    method,
    credentials: "same-origin",
    headers: {
      "x-requested-with": "portfolio",
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = res.headers.get("content-type")?.includes("json") ? await res.json() : null;
  if (!res.ok) {
    if (res.status === 401 && !url.startsWith("/api/auth/")) onUnauthorized();
    const issues = data?.issues as ApiError["issues"];
    // The path (rows.0.details.taxCountry) means nothing to the user: the message alone. The server
    // gives fields a user may get wrong a message of their own, so it says which field.
    const detail = issues?.length ? [...new Set(issues.map((i) => i.message))].join("; ") : "";
    throw new ApiError(res.status, detail || data?.error || res.statusText, issues, data ?? undefined);
  }
  return data as T;
}

/** Polls `fn` until `done` holds (e.g. waiting for a background sync), with a generous timeout. */
export async function pollUntil<T>(
  fn: () => Promise<T>,
  done: (v: T) => boolean,
  intervalMs = 2_000,
  timeoutMs = 20 * 60_000,
): Promise<T> {
  const until = Date.now() + timeoutMs;
  for (;;) {
    const v = await fn();
    if (done(v) || Date.now() > until) return v;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
}

/** Where a download link goes: the online demo has a saved copy (scripts/build-online-demo.js). */
export const downloadHref = (url: string) =>
  __STATIC_DEMO__ ? `${import.meta.env.BASE_URL}data/${getLang()}/files/${url.split("/").pop()}` : url;

// T is what the answer holds; for post and put, B is what the body holds. Both are the contract's types.
export const get = <T>(url: string) => api<T>("GET", url);
export function post<T>(url: string, body?: unknown): Promise<T>;
/** With the body's type B, the body has to be there. */
export function post<T, B>(url: string, body: B): Promise<T>;
export function post<T>(url: string, body?: unknown): Promise<T> {
  return api<T>("POST", url, body ?? {});
}
export const put = <T, B = unknown>(url: string, body: B) => api<T>("PUT", url, body);
export const del = <T>(url: string) => api<T>("DELETE", url);

// ---- Types of the API's answers and request bodies ----
// Those from @box3balans/contract are the API's own (ADR 0014); the rest still mirror the server and
// move there one group of routes at a time (#121).
export type { AccountKind, AccountOwner, AssetClass, Box3Category, Custody, MetalName, ProviderId, TxType, YearField };
export type {
  Account,
  AccountCreateBody,
  AccountUpdateBody,
  AccountYear,
  AccountYearRow,
  AccountYearsBody,
  ActivityEntries,
  ActivityEntity,
  ActivityEntry,
  ActivityRestored,
  ActualReturn,
  AllTime,
  AppSettings,
  AppSettingsBody,
  Asset,
  AssetCandidate,
  AssetCreateBody,
  AssetPriceBody,
  AssetUpdateBody,
  AttributionNote,
  AuthState,
  BackupInfo,
  BackupList,
  BackupPassphrase,
  BackupPassphraseBody,
  BackupRestoreBody,
  BackupRestored,
  BankImport,
  BankImportBody,
  BankYear,
  BenchmarkBody,
  Box3Config,
  Box3ConfigBody,
  Box3Overview,
  Box3PersonTax,
  Box3PersonTotals,
  Box3Rates,
  Box3Row,
  Box3Year,
  ChainInfo,
  ChecklistItem,
  CommitBody,
  CommitResult,
  Contribution,
  ContributionBody,
  CostCategory,
  CostLine,
  CostMethod,
  Costs,
  CostYear,
  CsvContribution,
  CsvType,
  Dossier,
  Forecast,
  FutureParams,
  FutureResponse,
  FutureRow,
  FxRate,
  HistoryPoint,
  HistoryResponse,
  Holding,
  IncomeEvent,
  IncomeResponse,
  ImportField,
  ImportMapping,
  ImportMappingBody,
  ImportUndone,
  Integration,
  IntegrationAdded,
  IntegrationCreateBody,
  IntegrationRemoved,
  IntegrationUpdateBody,
  Issue,
  IssueDismissBody,
  KeptValue,
  LeegwaardeTables,
  Lang,
  LatestPrice,
  LoginBody,
  MetalItem,
  MetalItemCreateBody,
  MetalItemUpdateBody,
  MetalPhotoAdded,
  MetalPhotoBody,
  MetalProduct,
  MetalsOverview,
  Mismatch,
  MoneyWeighted,
  NetworkDestination,
  NetworkInfo,
  NetworkOff,
  NetworkOffBody,
  NetworkRequest,
  Ok,
  PasswordChangeBody,
  PastImport,
  PdfContribution,
  PeildatumChecklist,
  PeriodReturn,
  Performance,
  Person,
  Plan,
  PlanBody,
  PlannedRow,
  PersonCreateBody,
  PersonUpdateBody,
  PortfolioView,
  PresetBody,
  PriceStatus,
  ProviderInfo,
  RealizedRow,
  RecoveryCodes,
  RecoveryCodesRenewBody,
  RefreshStatus,
  ReturnLine,
  ReturnPart,
  Returns,
  ReturnSection,
  RowStatus,
  SetupBody,
  SignedIn,
  StatementBody,
  StatementCheck,
  StatementRow,
  StoredMetalItem,
  StoredTransaction,
  Summary,
  SyncResult,
  SyncStarted,
  TaxByCountry,
  TaxReturn,
  Transaction,
  TransactionCreateBody,
  TransactionDeleted,
  TransactionList,
  TransactionUpdateBody,
  TransferCreateBody,
  TransferLegUpdateBody,
  TransferUnlinked,
  TwoFactorDisableBody,
  TwoFactorEnableBody,
  TwoFactorSetup,
  TwoFactorStatus,
  Upload,
  UploadBody,
  UpdateCheckBody,
  UpdateStatus,
  User,
  VersionInfo,
  WalletAddress,
  WalletAddressAdded,
  WalletAddressCreateBody,
  WalletAddressRemoved,
  WalletAddressUpdateBody,
  WalletSyncBody,
  WalletSyncResult,
  WithholdingRow,
  YearResult,
  YearStatement,
  YearStatementBody,
  YearStatementContributionBody,
} from "@box3balans/contract";
