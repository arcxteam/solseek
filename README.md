# SolSeek

**The verdict before you ape.** A native Android app for Seeker that scans any Solana token or tokenized stock, ETF or gold, explains its rug risk in plain language, lets you trade it in one wallet tap, and buzzes your phone before it rugs.

![SolSeek](docs/store/banner-1200x600.png)

📱 **APK Android:** [latest release](../../releases/latest) · 🎬 **Demo Video:** <https://youtu.be/ywRtdQsIiX4?si=CMtFeHyIn77CYcp6> · 🛰️ **API proxy:** Cloudflare Worker with our domain in `/worker`

## What is SolSeek?

SolSeek is a pocket Solana verdict scanner before you ape. Point it at a token (scan a QR, paste a pump.fun / DexScreener link, or select any address
in Telegram or X and tap **"Seek-Scan"**) and in a few seconds you get a 0–100 risk verdict with the reasons written as short
sentences: *"Supply can still be minted"*, *"Top 10 wallets hold 68%"*, *"Heavy selling in the last hour"*. Every number comes from
CoinGecko and GeckoTerminal onchain data.

### The problem

Most Solana tokens are bought from a phone, minutes after someone posts a contract address in a chat. Checking it properly means
opening several explorers and dashboards on a small screen, so most people skip it, and rugs, honeypots and dumping insiders win.

### What SolSeek does about it

| You want to… | SolSeek gives you |
|---|---|
| Know if a token is safe **before** buying | A plain-language risk verdict: mint/freeze authority, honeypot flag, holder concentration, liquidity, pool age, sell pressure |
| Not miss the exit | **SeekMe** alerts: take-profit, stop-loss and a **rug alarm** when liquidity drains, as push notifications and on a home-screen widget |
| Act in one tap | **Bull** (buy) / **Bear** (sell) through Jupiter, signed in your own wallet with Mobile Wallet Adapter. Quick chips or type any amount in SOL, tokens or USD |
| Compare stocks and crypto | **Markets:** Top Solana, Trending and New pools, plus tokenized stocks, ETFs and gold with their premium vs the real price |
| Spot rugs as they launch | **Rug Radar** on the Seek tab: the newest Solana pools, each already judged, with how many SolSeek would tell you to avoid right now |
| See your own bags | **Portfolio** tab: holdings, 24h change and PnL of the connected wallet, each token one tap from its risk verdict |
| Warn your friends | **Share verdict:** image + summary + a live verdict link, optionally signed by your wallet as proof of who checked it |

## Built for the Superteam Earn **Long Tail: Seeker Mobile Apps with CoinGecko Data** track.
> Started from the official `expo-kit-wallet` template (`npx solana-mobile@latest create`).

| Risk verdict | Signed verdict + share live | Markets: top Solana | Rug alarm push alert |
|---|---|---|---|
| ![](docs/screens/overview-verdict.jpg) | ![](docs/screens/share-verdict-live.jpg) | ![](docs/screens/top-solana-market.jpg) | ![](docs/screens/solseek-notify-alerts.jpg) |

<details>
<summary><b>More screens</b> (12 more, all from the release APK on a real phone)</summary>

| Seek: scan + Seeker perks | Rug Radar | Recent scans + preferences | Sign & share verdict |
|---|---|---|---|
| ![](docs/screens/scan-seeker-perks.jpg) | ![](docs/screens/rugradar-scan.jpg) | ![](docs/screens/preference-recent-scan.jpg) | ![](docs/screens/verdict-scan-sign.jpg) |

| Bull / Bear (Jupiter via MWA) | SeekMe alerts setup | Portfolio | Wallet actions (MWA) |
|---|---|---|---|
| ![](docs/screens/tab-market-buysell.jpg) | ![](docs/screens/tab-alerts-set.jpg) | ![](docs/screens/solseek-tab-portfolio.jpg) | ![](docs/screens/mwa-solana-action.jpg) |

| Markets: Trending | Markets: New pools | Tokenized stocks | Tokenized ETFs |
|---|---|---|---|
| ![](docs/screens/trending-solana-market.jpg) | ![](docs/screens/new-solana-token.jpg) | ![](docs/screens/stocks-solana-market.jpg) | ![](docs/screens/etf-solana-market.jpg) |

</details>

### Proof: a real signed verdict, as it lands in Telegram
This is the text SolSeek posts with the verdict image when you tap **Sign & share** (copied from Telegram, unedited).
The signature comes from the connected wallet over MWA `signMessages`, and the link opens a live verdict page with an
**Open in SolSeek** button.

> 🟠 **SKR (Seeker) scored 45/100: High risk on SolSeek**<br>
> • Supply can still be minted<br>
> • Top 10 wallets hold 62%<br>
> Price $0.008357 · Liquidity $492.0K<br>
> ✍️ Signed by GPz3…Gxnp (sig 25iLWUH8Y5gX…)
>
> 🔎 Live verdict: https://solseek-api.greyscope.xyz/t/SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3<br>
> 📲 Get SolSeek for Android: https://github.com/arcxteam/solseek/releases/latest
>
> `SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3`<br>
> On-chain data provided by GeckoTerminal · Powered by CoinGecko API

Numbers are live data at the time of the share, so the live link may show a different score today.

## Judges: 60-second test (no SOL needed)
**Wallet for testing:** Fake Wallet **`fakewallet-v1-release.apk`** from the Mobile Wallet Adapter release
[`@solana-mobile/wallet-standard-mobile@0.7.2`](https://github.com/solana-mobile/mobile-wallet-adapter/releases/tag/%40solana-mobile%2Fwallet-standard-mobile%400.7.2)
(11 Dec 2026), [direct download](https://github.com/solana-mobile/mobile-wallet-adapter/releases/download/%40solana-mobile/wallet-standard-mobile%400.7.2/fakewallet-v1-release.apk). Any newer release works too.
In the Fake Wallet always tap **AUTHORIZE** (the *Simulate…* buttons inject errors on purpose).

1. Install the SolSeek APK from the latest release (arm64 phones and x86_64 emulators) and the Fake Wallet above.
2. Onboarding → **Connect wallet & sign in** → choose Fake Wallet → **AUTHORIZE**. One Sign-In With Solana prompt, no fee.
   (Or **Explore without a wallet**; you can connect later from the wallet chip on Seek, **Wallet › Wallet actions**, or any Bull/Bear sheet.)
3. Paste `JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN` (or scan any token QR) → verdict in seconds.
4. **Sign & share**: the wallet signs the verdict (MWA `signMessages`), then the card, a summary and a live link open in the share sheet.
5. **Bull** shows a live Jupiter quote (with the DEXes it routes through) without a wallet. With a funded mainnet wallet (e.g. Phantom) the swap completes end to end.

Each wallet app is its own account: the Fake Wallet has its own test address (no funds), Phantom has yours. Whichever wallet you
authorize last is the connected one, and the address on the Seek chip changes with it. Use the Fake Wallet for connect/sign, a real
wallet for real swaps.

## Markets: Solana crypto and tokenized stocks in one tab
Tap **Markets** and a small pop-up lets you pick **Crypto**, **Stocks**, **ETFs** or **Gold**; the tab icon changes with it (SOL mark
for crypto, arrow-up for stocks).
- **Crypto:** *Top Solana* (SOL, JUP, SKR, BONK, WIF, TRUMP, PENGU, PUMP, MET, RAY), *Trending* (GeckoTerminal trending pools) and
  *New* (newest pools, flagged as the riskiest). Every row shows live price, 24h change and a liquidity badge; tap it for the full
  SolSeek risk verdict, or tap **Bull** to open the buy sheet straight away.

### Tokenized stocks in your pocket
The **Markets** tab (center of the tab bar) has a Crypto · Stocks · ETFs · Gold pop-up. Stocks / ETFs / Gold list tokenized assets that trade on Solana. For each asset it shows the CoinGecko RWA
reference price, every Solana token for it (xStocks, Ondo, Backpack Securities…), each token's onchain price, its
**premium or discount against the reference**, and its liquidity, with the deepest pool marked ★. One tap (**Bull**) buys it with SOL
through Jupiter, signed by MWA. Example from our API test (11 Dec 2026): NVDA reference $126.27, NVDAx $126.92 (+0.51%,
$3.8M liquidity), Ondo NVDAon $126.06 (−0.17%, only $1.6K liquidity → flagged "thin").

## Why it only makes sense on a phone
- **Camera:** scan token QR codes and Solana Pay codes.
- **Share sheet + text selection:** share a pump.fun/DexScreener link from any app to SolSeek, or
  select an address in Telegram, X or Chrome and tap **"Seek token"** in the selection menu
  (Android `ACTION_SEND` / `ACTION_PROCESS_TEXT`, handled by a small native Kotlin module in `modules/share-intent`).
- **Clipboard:** the home screen offers to check an address you just copied in Telegram or X.
- **Home-screen widget:** your watchlist with live prices and rug-alarm warnings, tap a row to open the
  token or tap Scan to open the camera (`src/features/scout/widget`).
- **Notifications and background work:** watchlist checks every 60 s while the app is open and about
  every 15 min in the background. Tapping a notification opens the token with the Bear (sell) sheet ready.
- **Wallet in your pocket:** one-tap Bull/Bear (buy/sell) signed by the phone's wallet over MWA, with any amount you type.
- **Haptics and share cards:** you feel the verdict (warning buzz vs success tick), and the verdict card is shared as an image
  with a summary and a live verdict link (`/t/<mint>` on the proxy, with an "Open in SolSeek" button) straight to Telegram or X.

## App layout
**Seek** (scan, paste, Seeker perks, Rug Radar, SeekMe alerts, recent scans) · **Wallet** (balance, activity, Wallet actions:
Sign In / Sign Message / Sign Transaction over MWA) · **Markets** (Crypto, Stocks, ETFs, Gold) · **Portfolio** · **Settings**.
Wallet pop-ups show the SolSeek icon and the proxy domain is linked to the APK with Digital Asset Links (`/.well-known/assetlinks.json`).

## Design
Dark-purple and lime UI (orange-red only for sell and risk), with the SolSeek logo as app icon, splash and header: animated onboarding with floating live coin logos and a price ticker, auto-advancing slides,
lime tab indicator with haptics and toasts, animated risk gauge, skeleton loaders, gradient actions, onboarding, custom icon and splash,
and a home-screen widget. Every CoinGecko number carries its attribution.

## How CoinGecko API is used
Every market, token, risk and portfolio number in the app comes from CoinGecko through our proxy (wallet SOL balances come from Solana RPC and swap quotes from Jupiter). Each data block is attributed with the official logos and a link: "Data powered by [CoinGecko]" for prices and market data, "On-chain data powered by [GeckoTerminal]" for onchain data, as the CoinGecko attribution guide asks.

| Feature | Endpoint |
|---|---|
| Price, liquidity, volume, FDV/MC | `/onchain/networks/solana/tokens/{address}` |
| Mint/freeze authority, honeypot flag, dev holding, GT score, holder distribution, launchpad status | `/onchain/networks/solana/tokens/{address}/info` |
| Top holders (top 40 + PnL in Seeker mode) | `/onchain/networks/solana/tokens/{address}/top_holders` |
| Pools, pool age, DEX, 1h tx counts | `/onchain/networks/solana/tokens/{address}/pools` |
| Buy/sell pressure, largest sell | `/onchain/networks/solana/tokens/{address}/trades` |
| 24h price chart (15-min candles, touch to scrub) | `/onchain/networks/solana/tokens/{address}/ohlcv/minute?aggregate=15` |
| Watchlist alerts (batched) | `/onchain/networks/solana/tokens/multi/{addresses}` |
| Pool link → token resolution | `/onchain/networks/solana/pools/{address}` |
| SKR price card on home | `/onchain/networks/solana/tokens/multi/{SKR mint}` |
| **Rug Radar:** newest pools + quick verdict per token | `/onchain/networks/solana/new_pools?include=base_token` + `/onchain/networks/solana/tokens/{mint}/info` |
| **Portfolio:** holdings, value, 24h change | `/onchain/wallets/{address}/balances?networks=solana` |
| **Portfolio:** realized / unrealized PnL per token | `/onchain/wallets/{address}/pnl?networks=solana` |
| **Markets → Stocks:** reference price of tokenized stocks, ETFs, gold | `/rwas/markets` |
| **Markets → Stocks:** every issuer's Solana mint (xStocks, Ondo, Backpack…) | `/rwas/{id}?tokens=true` |
| **Markets → Stocks:** onchain price + liquidity → premium vs reference | `/onchain/networks/solana/tokens/multi/{mints}` |
| **Markets → Crypto → Top Solana** | `/onchain/networks/solana/tokens/multi/{10 mints}?include=top_pools` |
| **Markets → Crypto → Trending** | `/onchain/networks/solana/trending_pools?include=base_token,dex` |
| **Markets → Crypto → New** | `/onchain/networks/solana/new_pools?include=base_token,dex` |
| Animated onboarding: SOL + Solana meme coins | `/coins/markets?category=solana-meme-coins` |
| **Live prices (~1s)** on token, Stocks and watchlist screens | WebSocket `OnchainSimpleTokenPrice` (G1), relayed by the Worker at `/v1/stream` |

The **risk score** (`worker/src/risk.ts`) turns these fields into 0–100 points. Each point it adds
comes with a sentence the user can read, for example "Supply can still be minted" or "Top 10 wallets
hold 62%".

**The key never ships in the APK.** The app only knows the public proxy URL
(`EXPO_PUBLIC_SOLSEEK_API_URL`). `COINGECKO_API_KEY` is a Cloudflare secret, and the proxy only
exposes a small allowlist of routes.

## How Solana Mobile is used
- **Sign-In With Solana on first launch** (`src/app/onboarding.tsx`): one prompt connects and signs, no SOL needed.
- **Signed verdicts** (`share-card.ts`): the wallet signs the verdict text with MWA `signMessages`, and the base58 signature is
  printed on the shared card so anyone can check who vouched for the scan.
- **Mobile Wallet Adapter** (`@wallet-ui/react-native-kit`): connect/disconnect, plus
  `signTransaction` for swaps. The flow is Jupiter `/order` → wallet signs over MWA → Jupiter
  `/execute` lands it (`src/features/scout/use-swap.ts`).
- **Sign-In With Solana + Seeker Genesis Token** (`use-seeker.ts`, `worker/src/siws.ts`): the server
  issues the SIWS payload, the wallet signs it, and the server verifies the signature. The server
  then checks that same address for an SGT with `@solana-mobile/skr-genesis-token` on mainnet. A
  verified Seeker gets an HMAC session that unlocks the **deep scan** (top 40 holders with PnL) and a
  30-token watchlist. Entitlement is decided on the server, never in the client.
- **Seeker extras:** primary `.skr` names beside top-holder addresses in the deep scan (`worker/src/skr.ts`,
  `@solana-mobile/skr-domain`, primary names only, cached), an SKR price card with one-tap buy, and the template's `.skr`
  display and Seeker badge.
- **dApp Store ready:** CI builds a release APK (never an AAB) signed with our own release key (from repo secrets, never in the repo),
  package `fun.solseek.app`. Store icon and banner are in `docs/store`, and the proxy domain publishes Digital Asset Links for the app.
- **Swaps:** Jupiter Swap API v2 Meta-Aggregator (`/order` + `/execute`): Metis (Raydium, Orca, Meteora DLMM…), JupiterZ RFQ, Dflow and OKX compete on every order. If the wallet confirm takes longer than the blockhash lives (`-1005`), SolSeek re-quotes once and asks for a new signature. No minimum trade size; keep ~0.003 SOL for fees and the token account.
- **Network:** CoinGecko data and swaps are Solana **mainnet**. Wallet connect and sign also work on
  devnet with the Fake Wallet.

## Setup
```bash
# 1. Proxy
cd worker && npm i
npx wrangler kv namespace create NONCES        # paste id into wrangler.toml
npx wrangler secret put COINGECKO_API_KEY
npx wrangler secret put SOLANA_MAINNET_RPC_URL   # a free Helius/Triton URL; public fallbacks are built in
npx wrangler secret put SESSION_SECRET          # any long random string
npx wrangler deploy

# 2. App
cp .env.example .env                            # set EXPO_PUBLIC_SOLSEEK_API_URL
npm i
npm run android                                 # development build (Expo Go is not supported)
```
To test the wallet without a real wallet, install the [Fake Wallet](https://github.com/solana-mobile/mobile-wallet-adapter/releases/download/%40solana-mobile/wallet-standard-mobile%400.7.2/fakewallet-v1-release.apk) (`fakewallet-v1-release.apk`, MWA release 0.7.2)
or run `npx solana-mobile@latest device install fakewallet`.

**Release APK:** push a tag `v*` and GitHub Actions builds the APK and attaches it to the release
(`.github/workflows/android-apk.yml`). Set the repo variable `SOLSEEK_API_URL` first. To sign with your own release key, add the
repo secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD`; without them the
APK is signed with the debug key.

## Honest limits
- The banner is an illustration. All screenshots in `docs/screens/` and the demo video are recorded on a real phone running the release APK.
- SolSeek uses **Mobile Wallet Adapter** (via `@wallet-ui/react-native-kit`) for every wallet action. It does **not** use the separate
  Seeker Connect SDK; on a Seeker, MWA connects to the Seeker's built-in wallet.
- Background checks run at Android's minimum interval of about 15 minutes. Checks are near-real-time
  only while the app is open. The roadmap adds server-side push.
- The widget refreshes when the app updates the watchlist, when you tap ↻, and every 30 minutes
  (Android's minimum for widgets).
- Sharing an X post shares only the post URL, not its text. For posts, select the address and use "Seek token".
- Holder data from CoinGecko is in beta. When a field is missing, the report says "data
  unavailable" instead of guessing.
- `SGT_DEV_ALLOWLIST` exists only so Seeker mode can be demoed without a Seeker. It is empty in the
  judged build. <!-- If Seeker mode in the video used the allowlist, replace this comment with: "Seeker mode in the demo video is shown with the dev allowlist because we do not own a Seeker device." -->

## Roadmap
SeekMe take-profit / stop-loss executed on-chain with Jupiter Trigger orders · server-side push alerts · dApp Store listing · Seeker Connect SDK · more languages.
