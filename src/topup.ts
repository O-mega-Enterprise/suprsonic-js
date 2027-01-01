// Canonical in packages/typescript-sdk/src. The standalone AI SDK carries a checked copy.
import { spawnSync } from "node:child_process";

interface TopupOptions {
  key: string;
  baseUrl: string;
  command: string;
  source: string;
  userAgent: string;
  say: (line: string) => void;
  err: (line: string) => void;
  fetchImpl: typeof fetch;
}

function checkoutTerms(offer: Record<string, unknown>): string | undefined {
  const { kind, price_usd: price, credits, valid_months: months, then_usd_per_month: renewal } = offer;
  if (typeof price !== "number" || price < 0) return;
  if (kind === "trial") {
    if (typeof renewal !== "number" || typeof credits !== "number" || typeof offer.card_required !== "boolean") return;
    const card = offer.card_required ? "card required, " : "";
    return `${credits} credits, $${price} today, ${card}then $${renewal}/month unless canceled`;
  }
  if (offer.recurring || price === 0) return;
  const expiry = typeof months === "number" ? `, valid for ${months} months` : "";
  if (kind === "volume_balance") return `$${price} once, prepaid balance${expiry}`;
  if (kind === "credit_pack" && typeof credits === "number") return `${credits} credits, $${price} once${expiry}`;
}

function openCheckout(url: string): boolean {
  // Pass the URL as a single argument, outside the shell, including on Windows.
  const [program, ...args] = process.platform === "win32" ? ["rundll32.exe", "url.dll,FileProtocolHandler"]
    : [process.platform === "darwin" ? "open" : "xdg-open"];
  return spawnSync(program, [...args, url], { stdio: "ignore" }).status === 0;
}

export async function runTopup(args: string[], options: TopupOptions): Promise<number> {
  const { command, key, baseUrl, fetchImpl, userAgent, source, say, err } = options;
  const fail = (message: string) => { err(message); return 1; };
  const usage = `Usage: ${command} topup [pack] [--open]`;
  let pack: string | undefined;
  let open = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--open" || arg === "-o") {
      open = true;
      continue;
    }
    const value = (arg === "--pack" ? args[++i] : arg.startsWith("--pack=") ? arg.slice(7) : arg)?.trim();
    if (!value || value.startsWith("-") || pack) return fail(usage);
    pack = value;
  }
  const params = new URLSearchParams({ source });
  if (pack) params.set("pack", pack);
  const unavailable = "Could not load checkout terms. Visit https://suprsonic.ai/plans.";
  try {
    const response = await fetchImpl(`${baseUrl}/v1/account/topup?${params}`, {
      method: "GET", headers: { Authorization: `Bearer ${key}`, "User-Agent": userAgent },
    });
    if (response.status === 401) return fail(`API key was refused. Run ${command} login --force.`);
    const body = await response.json();
    if (response.status === 422) {
      const reason = body?.error?.detail ?? body?.error?.message ?? body?.detail;
      return fail(typeof reason === "string" ? reason : usage);
    }
    if (!response.ok || body?.success === false) return fail(unavailable);
    const data = body?.data ?? body;
    const offer = data?.selected_offer;
    const terms = offer && checkoutTerms(offer);
    const url = data?.checkout_url;
    if (!terms || !offer.name || typeof url !== "string" || url !== offer.url ||
        !url.startsWith("https://suprsonic.ai/api/subscription/")) return fail(unavailable);

    if (typeof data.credits === "number") say(`Balance: ${data.credits} credits`);
    if (typeof data.balance_usd === "number") say(`Prepaid balance: $${data.balance_usd}`);
    say(`${offer.name} (${terms})`);
    say(`Private Stripe checkout link for this account. Review before confirming payment.\n  ${url}`);
    if (open && !openCheckout(url)) say("Could not launch a browser. Open the link above.");
    return 0;
  } catch {
    return fail(unavailable);
  }
}
