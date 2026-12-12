# SolSeek

**Verdict before you ape.** A native Android app for Seeker that scans any Solana token or tokenized stock, explains its rug risk in plain language, lets you trade it in one wallet tap, and buzzes your phone before it rugs.

![SolSeek](docs/store/banner-1200x600.png)

📱 **APK:** [latest release](../../releases/latest) · 🎬 **Demo (3 min):** <VIDEO_LINK> · 🛰️ **API proxy:** Cloudflare Worker in `/worker`

## What is SolSeek?
SolSeek is a pocket Solana verdict scanner before you ape. Point it at a token (scan a QR, paste a pump.fun / DexScreener link, or select an address
in Telegram or X and tap **"Seek token"**) and in a few seconds you get a 0–100 risk verdict with the reasons written as short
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
| See your own bags | **Portfolio:** holdings, 24h change and PnL of the connected wallet, each token one tap from its risk verdict |
| Warn your friends | **Share verdict:** image + summary + a live verdict link, optionally signed by your wallet as proof of who checked it |

> Built for the Superteam Earn **Long Tail: Seeker Mobile Apps with CoinGecko Data** track.
> Started from the official `expo-kit-wallet` template (`npx solana-mobile@latest create`).

| "Seek token" from Telegram | Risk report | Markets pop-up | Alert → Bear |
|---|---|---|---|
| ![](docs/screens/share.png) | ![](docs/screens/report.png) | ![](docs/screens/markets.png) | ![](docs/screens/alert.png) |

## Judges: 60-second test (no SOL needed)
**Wallet for testing:** Fake Wallet **`fakewallet-v1-release.apk`** from the Mobile Wallet Adapter release
[`@solana-mobile/wallet-standard-mobile@0.7.2`](https://github.com/solana-mobile/mobile-wallet-adapter/releases/tag/%40solana-mobile%2Fwallet-standard-mobile%400.7.2)
(11 Dec 2026), [direct download](https://github.com/solana-mobile/mobile-wallet-adapter/releases/download/%40solana-mobile/wallet-standard-mobile%400.7.2/fakewallet-v1-release.apk). Any newer release works too.
In the Fake Wallet always tap **AUTHORIZE** (the *Simulate…* buttons inject errors on purpose).

1. Install the SolSeek APK from the latest release (arm64 phones and x86_64 emulators) and the Fake Wallet above.
2. Onboarding → **Connect wallet & sign in** → choose Fake Wallet → **AUTHORIZE**. One Sign-In With Solana prompt, no fee.
   (Or **Explore without a wallet**; you can connect later from the wallet chip on Seek, Tools, or any Bull/Bear sheet.)
3. Paste `JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN` (or scan any token QR) → verdict in seconds.
4. **Sign & share**: the wallet signs the verdict (MWA `signMessages`), then the card, a summary and a live link open in the share sheet.
5. **Bull** shows a live Jupiter quote without a wallet. With a funded mainnet wallet (e.g. Phantom) the swap completes end to end.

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

## Design
Dark-purple and lime UI (orange-red only for sell and risk), with the SolSeek logo as app icon, splash and header: animated onboarding with floating live coin logos and a price ticker, auto-advancing slides,
lime tab indicator with haptics and toasts, animated risk gauge, skeleton loaders, gradient actions, onboarding, custom icon and splash,
and a home-screen widget. Every CoinGecko number carries its attribution.

## How CoinGecko API is used
Every number in the app comes from CoinGecko through our proxy, and each data block is attributed
with the official logos: "Data powered by [CoinGecko]" for prices and market data, "On-chain data powered by [GeckoTerminal]" for onchain data.

| Feature | Endpoint |
|---|---|
| Price, liquidity, volume, FDV/MC | `/onchain/networks/solana/tokens/{address}` |
| Mint/freeze authority, honeypot flag, dev holding, GT score, holder distribution, launchpad status | `/onchain/networks/solana/tokens/{address}/info` |
| Top holders (top 40 + PnL in Seeker mode) | `/onchain/networks/solana/tokens/{address}/top_holders` |
| Pools, pool age, DEX, 1h tx counts | `/onchain/networks/solana/tokens/{address}/pools` |
| Buy/sell pressure, largest sell | `/onchain/networks/solana/tokens/{address}/trades` |
| 48h price chart | `/onchain/networks/solana/tokens/{address}/ohlcv/hour` |
| Watchlist alerts (batched) | `/onchain/networks/solana/tokens/multi/{addresses}` |
| Pool link → token resolution | `/onchain/networks/solana/pools/{address}` |
| SKR price card on home | `/onchain/networks/solana/tokens/multi/{SKR mint}` |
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
- **dApp Store ready:** CI builds an APK (never an AAB), optionally signed with a release keystore from repo secrets. Store
  assets are in `docs/store`, package `fun.solseek.app`.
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
(`.github/workflows/android-apk.yml`). Set the repo variable `SOLSEEK_API_URL` first.

## Honest limits
- Screenshots and the demo video are recorded on a real phone running the release APK. No mock-ups are used.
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
  judged build. <If used in the video, say so here.>

## Roadmap
Server-side push alerts · dApp Store release · Seeker Connect SDK.
