import { bech32 } from "@scure/base";
import { D, type Decimal } from "../lib/decimal.js";
import { getJson } from "../lib/http.js";
import type { AssetRef, Balance } from "../sync/types.js";
import { ChainError, type ChainAdapter, type ChainContext, type Fee, type Movement, type Reward } from "./types.js";
import { msg, tr } from "../i18n/index.js";

const API = "https://cronos-pos.org/explorer/api/v1";
const DENOM = "basecro";
const UNITS = D(100_000_000);
// A transaction that sends to thousands of addresses (spam) is over a megabyte, so small pages.
const PAGE = 50;

interface Coin {
  denom: string;
  amount: string;
}
type Coins = Coin | Coin[] | null | undefined;

/** An IBC transfer from or to another chain, as the explorer adds it to the relayer's message. */
interface IbcTransfer {
  sender?: string;
  receiver?: string;
  denom?: string;
  amount?: string;
  success?: boolean;
  refundReceiver?: string;
  refundDenom?: string;
  refundAmount?: string;
}

/** The fields read from a message; which ones it has depends on its type. */
interface Content {
  msgIndex?: number;
  fromAddress?: string;
  toAddress?: string;
  delegatorAddress?: string;
  recipientAddress?: string;
  sender?: string;
  voter?: string;
  amount?: Coins;
  autoClaimedRewards?: Coins;
  inputs?: { address: string; amount: Coins }[];
  outputs?: { address: string; amount: Coins }[];
  params?: {
    sender?: string;
    signer?: string;
    token?: Coin;
    packetSequence?: string;
    packet?: { sourcePort: string; sourceChannel: string };
    maybeMsgTransfer?: IbcTransfer | null;
  };
}

interface PosTx {
  hash: string;
  blockHeight: number;
  blockTime: string;
  success: boolean;
  fee: Coins;
  feePayer?: string;
  messages: { type: string; content: Content }[];
}

interface PosAccount {
  balance: Coins;
  bondedBalance: Coins;
  unbondingBalance: Coins;
}

/** CRO in a list of coins; other tokens on the chain are left out. */
const cro = (c: Coins): Decimal =>
  (Array.isArray(c) ? c : c ? [c] : [])
    .filter((x) => x.denom === DENOM)
    .reduce((s, x) => s.plus(x.amount), D(0))
    .div(UNITS);

/** Who pays the fee: the named payer, else whoever signed the first message. */
function payer(t: PosTx): string | undefined {
  const c = t.messages[0]?.content;
  return (
    t.feePayer ||
    c?.fromAddress ||
    c?.delegatorAddress ||
    c?.sender ||
    c?.voter ||
    c?.params?.sender ||
    c?.params?.signer ||
    c?.inputs?.[0]?.address
  );
}

/** What a message pays out or takes: money moved, and staking rewards claimed with it. */
function effect(type: string, c: Content, me: string): { moved: Decimal; reward: Decimal } {
  let moved = D(0);
  let reward = D(0);
  const p = c.params;
  const ibc = p?.maybeMsgTransfer;
  // Several relayers may deliver the same packet; only the first counts, the others have no sequence.
  const delivered = !!p?.packetSequence && p.packetSequence !== "0";
  switch (type) {
    case "MsgSend":
      if (c.toAddress === me) moved = moved.plus(cro(c.amount));
      if (c.fromAddress === me) moved = moved.minus(cro(c.amount));
      break;
    case "MsgMultiSend":
      for (const o of c.outputs ?? []) if (o.address === me) moved = moved.plus(cro(o.amount));
      for (const i of c.inputs ?? []) if (i.address === me) moved = moved.minus(cro(i.amount));
      break;
    // Staked CRO stays yours, but staking more or less also pays the rewards so far.
    case "MsgDelegate":
    case "MsgUndelegate":
    case "MsgBeginRedelegate":
      if (c.delegatorAddress === me) reward = cro(c.autoClaimedRewards);
      break;
    case "MsgWithdrawDelegatorReward":
      if (c.recipientAddress === me) reward = cro(c.amount);
      break;
    case "MsgTransfer":
      if (p?.sender === me) moved = cro(p.token).neg();
      break;
    case "MsgRecvPacket": {
      // CRO coming home carries the path it left by; anything else is another chain's token.
      const home = `${p?.packet?.sourcePort}/${p?.packet?.sourceChannel}/${DENOM}`;
      if (delivered && ibc?.success && ibc.receiver === me && ibc.denom === home) moved = D(ibc.amount ?? 0).div(UNITS);
      break;
    }
    // Not accepted by the other chain, or not in time: the money comes back.
    case "MsgAcknowledgement":
      if (delivered && ibc && !ibc.success && ibc.sender === me && ibc.denom === DENOM)
        moved = D(ibc.amount ?? 0).div(UNITS);
      break;
    case "MsgTimeout":
      if (delivered && ibc?.refundReceiver === me && ibc.refundDenom === DENOM)
        moved = D(ibc.refundAmount ?? 0).div(UNITS);
      break;
  }
  return { moved, reward };
}

/**
 * Cronos POS (formerly Crypto.org Chain), addresses that start with cro1, via the chain's own
 * explorer. Not Cronos itself, the EVM chain with 0x addresses. CRO that's staked or being unstaked
 * counts as yours; rewards count from the moment they're claimed.
 */
export function cronosPosAdapter(): ChainAdapter {
  const native: AssetRef = { kind: "crypto", symbol: "CRO", coingeckoId: "crypto-com-chain", name: "Cronos" };

  /** The address's transactions, newest first, down to and including block `from`. */
  async function transactions(ctx: ChainContext, address: string, from: number): Promise<PosTx[]> {
    const out = new Map<string, PosTx>();
    for (let page = 1; ; page++) {
      const r = await getJson<{ result: PosTx[] | null; pagination: { total_page: number } }>(
        `${API}/accounts/${address}/transactions?pagination=offset&page=${page}&limit=${PAGE}&order=height.desc`,
        { fetchFn: ctx.fetchFn, retries: 3, timeoutMs: 30_000 },
      );
      const txs = r.result ?? [];
      // A new transaction in the meantime shifts the pages, so one may come twice.
      for (const t of txs) if (t.blockHeight >= from) out.set(t.hash, t);
      if (page >= r.pagination.total_page || txs.some((t) => t.blockHeight < from)) return [...out.values()];
      await ctx.sleep(300);
    }
  }

  return {
    id: "cronos-pos",
    label: "Cronos POS",
    nativeSymbol: "CRO",
    addressHint: msg("cro1… address"),
    supportsXpub: false,

    normalise(input) {
      const s = input.trim().toLowerCase();
      try {
        const { prefix, words } = bech32.decode(s as `${string}1${string}`);
        if (prefix === "cro" && [20, 32].includes(bech32.fromWords(words).length)) return s;
      } catch {
        // fall through
      }
      throw new ChainError(tr("Not a valid Cronos POS address (starts with cro1)"));
    },

    async fetch(inputs, ctx) {
      const since = (ctx.cursor?.heights as Record<string, number> | undefined) ?? {};
      const heights: Record<string, number> = { ...since };
      const movements: Movement[] = [];
      const fees: Fee[] = [];
      const rewards: Reward[] = [];
      const balances: Balance[] = [];

      for (const { address } of inputs) {
        for (const t of await transactions(ctx, address, since[address] ?? 0)) {
          heights[address] = Math.max(heights[address] ?? 0, t.blockHeight);
          const base = { tx: t.hash, at: new Date(t.blockTime), asset: native };
          const fee = cro(t.fee);
          if (fee.gt(0) && payer(t) === address) fees.push({ ...base, amount: fee });
          // A failed transaction costs its fee, and nothing else.
          if (!t.success) continue;
          let reward = D(0);
          for (const m of t.messages) {
            const e = effect(m.type.split(".").at(-1)!, m.content, address);
            if (!e.moved.isZero()) movements.push({ ...base, amount: e.moved });
            reward = reward.plus(e.reward);
          }
          if (reward.gt(0))
            rewards.push({
              id: `${t.hash}:reward:${address}`,
              kind: "reward",
              at: base.at,
              asset: native,
              amount: reward,
              note: "Staking reward",
            });
        }
        const { result: a } = await getJson<{ result: PosAccount }>(`${API}/accounts/${address}`, {
          fetchFn: ctx.fetchFn,
          retries: 3,
          timeoutMs: 30_000,
        });
        balances.push({
          asset: native,
          quantity: cro(a.balance).plus(cro(a.bondedBalance)).plus(cro(a.unbondingBalance)).toFixed(),
        });
      }
      return { movements, fees, rewards, balances, cursor: { heights }, warnings: [] };
    },
  };
}
