import type * as Contract from "@box3balans/contract";
import { describe, expectTypeOf, it } from "vitest";
import type { z } from "zod";
import type * as schema from "../src/db/schema.js";
import type { Category, configSchema } from "../src/domain/box3.js";
import type { CostCategory } from "../src/domain/costs.js";
import type { CostMethod, TxType } from "../src/domain/ledger.js";
import type { AssetClassKey } from "../src/domain/portfolio.js";
import type { Language } from "../src/domain/settings.js";
import type { ReturnSection } from "../src/domain/taxReturn.js";
import type { AuditAction, AuditEntity } from "../src/lib/audit.js";
import type { YEARLY_ONLY_KIND_LIST } from "../src/domain/yearly.js";
import type { mappingSchema } from "../src/import/mapping.js";
import type { YearField } from "../src/import/yearStatement.js";
import type * as Accounts from "../src/routes/accounts.js";
import type * as Analytics from "../src/routes/analytics.js";
import type * as Assets from "../src/routes/assets.js";
import type * as Attention from "../src/routes/attention.js";
import type * as Auth from "../src/routes/auth.js";
import type * as Backups from "../src/routes/backups.js";
import type * as Household from "../src/routes/household.js";
import type * as Imports from "../src/routes/imports.js";
import type * as Integrations from "../src/routes/integrations.js";
import type * as Metals from "../src/routes/metals.js";
import type * as Network from "../src/routes/network.js";
import type * as Returns from "../src/routes/returns.js";
import type * as Transactions from "../src/routes/transactions.js";
import type * as Updates from "../src/routes/updates.js";
import type * as Wallets from "../src/routes/wallets.js";

// The contract's types against the server's own (ADR 0014). Checked by `npm run typecheck`: running
// these tests only shows that they compile. Each comparison goes both ways, so a word added on one
// side and not the other fails.

/** The values of a database enum. */
type EnumOf<E extends { enumValues: readonly string[] }> = E["enumValues"][number];

describe("the words the whole API shares", () => {
  it("are the database's own lists", () => {
    expectTypeOf<Contract.AssetClass>().toEqualTypeOf<EnumOf<typeof schema.assetClass>>();
    expectTypeOf<Contract.AccountKind>().toEqualTypeOf<EnumOf<typeof schema.accountKind>>();
    expectTypeOf<Contract.AccountOwner>().toEqualTypeOf<EnumOf<typeof schema.accountOwner>>();
    expectTypeOf<Contract.Custody>().toEqualTypeOf<EnumOf<typeof schema.childCustody>>();
    expectTypeOf<Contract.TxType>().toEqualTypeOf<EnumOf<typeof schema.txType>>();
    expectTypeOf<Contract.MetalName>().toEqualTypeOf<EnumOf<typeof schema.metal>>();
    expectTypeOf<Contract.ProviderId>().toEqualTypeOf<EnumOf<typeof schema.integrationProvider>>();
  });

  it("are the domain's own words, under the API's names", () => {
    expectTypeOf<Contract.AssetClass>().toEqualTypeOf<AssetClassKey>();
    expectTypeOf<Contract.TxType>().toEqualTypeOf<TxType>();
    expectTypeOf<Contract.YearField>().toEqualTypeOf<YearField>();
    expectTypeOf<Contract.Box3Category>().toEqualTypeOf<Category>();
    expectTypeOf<Contract.Lang>().toEqualTypeOf<Language>();
    expectTypeOf<Contract.CostMethod>().toEqualTypeOf<CostMethod>();
    expectTypeOf<Contract.CostCategory>().toEqualTypeOf<CostCategory>();
    expectTypeOf<Contract.ReturnSection>().toEqualTypeOf<ReturnSection>();
    expectTypeOf<Contract.ActivityEntity>().toEqualTypeOf<AuditEntity>();
    expectTypeOf<Contract.ActivityAction>().toEqualTypeOf<AuditAction>();
    expectTypeOf<Contract.YearlyOnlyKind>().toEqualTypeOf<(typeof YEARLY_ONLY_KIND_LIST)[number]>();
  });
});

// What the web app sends: each route's zod schema, as it takes a body (before defaults fill in), is
// the contract's type for it.
describe("what the requests carry", () => {
  it("signing in and two-step verification", () => {
    expectTypeOf<z.input<typeof Auth.setupBody>>().toEqualTypeOf<Contract.SetupBody>();
    expectTypeOf<z.input<typeof Auth.loginBody>>().toEqualTypeOf<Contract.LoginBody>();
    expectTypeOf<z.input<typeof Auth.twoFactorEnableBody>>().toEqualTypeOf<Contract.TwoFactorEnableBody>();
    expectTypeOf<z.input<typeof Auth.twoFactorDisableBody>>().toEqualTypeOf<Contract.TwoFactorDisableBody>();
    expectTypeOf<z.input<typeof Auth.recoveryCodesRenewBody>>().toEqualTypeOf<Contract.RecoveryCodesRenewBody>();
    expectTypeOf<z.input<typeof Auth.passwordChangeBody>>().toEqualTypeOf<Contract.PasswordChangeBody>();
  });

  it("the household", () => {
    expectTypeOf<z.input<typeof Household.personCreateBody>>().toEqualTypeOf<Contract.PersonCreateBody>();
    expectTypeOf<z.input<typeof Household.personUpdateBody>>().toEqualTypeOf<Contract.PersonUpdateBody>();
  });

  it("accounts and their values per year", () => {
    expectTypeOf<z.input<typeof Accounts.accountCreateBody>>().toEqualTypeOf<Contract.AccountCreateBody>();
    expectTypeOf<z.input<typeof Accounts.accountUpdateBody>>().toEqualTypeOf<Contract.AccountUpdateBody>();
    expectTypeOf<z.input<typeof Accounts.accountYearsBody>>().toEqualTypeOf<Contract.AccountYearsBody>();
    expectTypeOf<z.input<typeof Accounts.bankImportBody>>().toEqualTypeOf<Contract.BankImportBody>();
    expectTypeOf<z.input<typeof Accounts.yearStatementBody>>().toEqualTypeOf<Contract.YearStatementBody>();
    expectTypeOf<
      z.input<typeof Accounts.yearStatementContributionBody>
    >().toEqualTypeOf<Contract.YearStatementContributionBody>();
  });

  it("assets", () => {
    expectTypeOf<z.input<typeof Assets.assetCreateBody>>().toEqualTypeOf<Contract.AssetCreateBody>();
    expectTypeOf<z.input<typeof Assets.assetUpdateBody>>().toEqualTypeOf<Contract.AssetUpdateBody>();
    expectTypeOf<z.input<typeof Assets.assetPriceBody>>().toEqualTypeOf<Contract.AssetPriceBody>();
  });

  it("transactions", () => {
    expectTypeOf<z.input<typeof Transactions.transactionCreateBody>>().toEqualTypeOf<Contract.TransactionCreateBody>();
    expectTypeOf<z.input<typeof Transactions.transferCreateBody>>().toEqualTypeOf<Contract.TransferCreateBody>();
    expectTypeOf<z.input<typeof Transactions.transferLegUpdateBody>>().toEqualTypeOf<Contract.TransferLegUpdateBody>();
    // Changing one has no schema of its own: the route checks the stored transaction with the body over
    // it against the adding schema.
    expectTypeOf<
      Partial<z.input<typeof Transactions.transactionCreateBody>>
    >().toEqualTypeOf<Contract.TransactionUpdateBody>();
  });

  it("metals", () => {
    expectTypeOf<z.input<typeof Metals.metalItemCreateBody>>().toEqualTypeOf<Contract.MetalItemCreateBody>();
    expectTypeOf<z.input<typeof Metals.metalPhotoBody>>().toEqualTypeOf<Contract.MetalPhotoBody>();
    // Changing one has no schema of its own: the route checks the stored item with the body over it
    // against the adding schema.
    expectTypeOf<Partial<z.input<typeof Metals.metalItemCreateBody>>>().toEqualTypeOf<Contract.MetalItemUpdateBody>();
  });

  it("connections", () => {
    expectTypeOf<z.input<typeof Integrations.integrationCreateBody>>().toEqualTypeOf<Contract.IntegrationCreateBody>();
    expectTypeOf<z.input<typeof Integrations.integrationUpdateBody>>().toEqualTypeOf<Contract.IntegrationUpdateBody>();
    expectTypeOf<z.input<typeof Imports.statementBody>>().toEqualTypeOf<Contract.StatementBody>();
  });

  it("imports", () => {
    expectTypeOf<z.input<typeof mappingSchema>>().toEqualTypeOf<Contract.ImportMappingBody>();
    expectTypeOf<z.output<typeof mappingSchema>>().toEqualTypeOf<Contract.ImportMapping>();
    expectTypeOf<z.input<typeof Imports.uploadBody>>().toEqualTypeOf<Contract.UploadBody>();
    expectTypeOf<z.input<typeof Imports.planBody>>().toEqualTypeOf<Contract.PlanBody>();
    expectTypeOf<z.input<typeof Imports.commitBody>>().toEqualTypeOf<Contract.CommitBody>();
    expectTypeOf<z.input<typeof Imports.contributionBody>>().toEqualTypeOf<Contract.ContributionBody>();
    expectTypeOf<z.input<typeof Imports.presetBody>>().toEqualTypeOf<Contract.PresetBody>();
  });

  it("wallets", () => {
    expectTypeOf<z.input<typeof Wallets.walletAddressCreateBody>>().toEqualTypeOf<Contract.WalletAddressCreateBody>();
    expectTypeOf<z.input<typeof Wallets.walletAddressUpdateBody>>().toEqualTypeOf<Contract.WalletAddressUpdateBody>();
    expectTypeOf<z.input<typeof Wallets.walletSyncBody>>().toEqualTypeOf<Contract.WalletSyncBody>();
  });

  it("analysis", () => {
    expectTypeOf<z.input<typeof Analytics.appSettingsBody>>().toEqualTypeOf<Contract.AppSettingsBody>();
  });

  it("box 3", () => {
    expectTypeOf<z.input<typeof configSchema>>().toEqualTypeOf<Contract.Box3ConfigBody>();
  });

  it("attention", () => {
    expectTypeOf<z.input<typeof Attention.issueDismissBody>>().toEqualTypeOf<Contract.IssueDismissBody>();
  });

  it("backups", () => {
    expectTypeOf<z.input<typeof Backups.backupPassphraseBody>>().toEqualTypeOf<Contract.BackupPassphraseBody>();
    expectTypeOf<z.input<typeof Backups.backupRestoreBody>>().toEqualTypeOf<Contract.BackupRestoreBody>();
  });

  it("updates", () => {
    expectTypeOf<z.input<typeof Updates.updateCheckBody>>().toEqualTypeOf<Contract.UpdateCheckBody>();
  });

  it("network", () => {
    expectTypeOf<z.input<typeof Network.networkOffBody>>().toEqualTypeOf<Contract.NetworkOffBody>();
  });

  it("returns", () => {
    expectTypeOf<z.input<typeof Returns.benchmarkBody>>().toEqualTypeOf<Contract.BenchmarkBody>();
  });
});
