import { getSeekerGenesisTokens } from '@solana-mobile/skr-genesis-token'
import { address as toAddress, createSolanaRpc, getBase58Encoder } from '@solana/kit'
import { verifySignIn } from '@solana/wallet-standard-util'
import { BASE58, type Env, HttpError } from './env'
import { rpcHost, rpcUrls } from './rpc'

const SESSION_TTL_S = 7 * 24 * 3600

/** Step 1 (server): issue the full SIWS payload and pin every field. */
export async function issueNonce(env: Env) {
  const issuedAt = new Date()
  const nonce = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('')
  const payload = {
    chainId: 'solana:mainnet', // SGTs only exist on mainnet
    domain: env.APP_DOMAIN,
    uri: `https://${env.APP_DOMAIN}`,
    statement: 'Sign in to SolSeek to verify Seeker ownership',
    version: '1',
    nonce,
    issuedAt: issuedAt.toISOString(),
    expirationTime: new Date(issuedAt.getTime() + 300_000).toISOString(),
  }
  await env.NONCES.put(nonce, JSON.stringify(payload), { expirationTtl: 300 })
  return payload
}

interface VerifyBody {
  address: string
  nonce: string
  signature: number[] | string
  signedMessage: number[] | string
}

const B64 = /^[A-Za-z0-9+/_-]+={0,2}$/

/** Bytes from a number[] / Uint8Array-as-array / base64 string. */
function toBytes(v: unknown): Uint8Array | null {
  if (Array.isArray(v) && v.every((n) => Number.isInteger(n) && n >= 0 && n < 256)) return new Uint8Array(v as number[])
  if (typeof v === 'string' && B64.test(v)) return b64ToBytes(v)
  return null
}
function b64ToBytes(s: string) {
  return Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
}
/**
 * Some MWA wallets / library versions hand back the base64 TEXT of the signature and message as bytes
 * (88 bytes instead of 64). That was the "bad_signature" error. Detect it and decode once more.
 */
function unwrapBase64(bytes: Uint8Array, looksRight: (b: Uint8Array) => boolean) {
  if (looksRight(bytes)) return bytes
  const text = new TextDecoder().decode(bytes)
  if (B64.test(text)) {
    try {
      const d = b64ToBytes(text)
      if (looksRight(d)) return d
    } catch {}
  }
  return bytes
}

const SIWS_RE = /wants you to sign in with your Solana account:\n([1-9A-HJ-NP-Za-km-z]{32,44})/

async function ed25519Verify(publicKey: Uint8Array, signature: Uint8Array, message: Uint8Array) {
  for (const algo of [{ name: 'Ed25519' }, { name: 'NODE-ED25519', namedCurve: 'NODE-ED25519' }]) {
    try {
      const key = await crypto.subtle.importKey('raw', publicKey, algo, false, ['verify'])
      return await crypto.subtle.verify(algo, key, signature, message)
    } catch {}
  }
  return false
}

/**
 * Steps 3-5 (server): verify SIWS, then check that same address for an SGT.
 * Verification is done on the EXACT bytes the wallet signed (wallets format the SIWS text slightly
 * differently, e.g. Phantom vs Fake Wallet), checking: our domain, our one-time nonce, and an
 * ed25519 signature by the address written in the message.
 */
export async function verifySeeker(env: Env, body: VerifyBody) {
  const { nonce } = body ?? ({} as VerifyBody)
  if (typeof nonce !== 'string') throw new HttpError(400, 'bad_nonce')
  const sigIn = toBytes(body?.signature)
  const msgIn = toBytes(body?.signedMessage)
  if (!sigIn) throw new HttpError(400, 'bad_signature')
  if (!msgIn) throw new HttpError(400, 'bad_message')
  const signature = unwrapBase64(sigIn, (b) => b.length === 64)
  const signedMessage = unwrapBase64(msgIn, (b) => new TextDecoder().decode(b).includes('wants you to sign in'))
  if (signature.length !== 64) throw new HttpError(400, 'bad_signature')

  // KV is not atomic: get-then-delete narrows but does not close the replay window.
  // For production, move nonces to a Durable Object.
  const stored = await env.NONCES.get(nonce)
  if (!stored) throw new HttpError(401, 'nonce_invalid_or_used')
  await env.NONCES.delete(nonce)
  const issued = JSON.parse(stored)

  const text = new TextDecoder().decode(signedMessage)
  const m = text.match(SIWS_RE)
  if (!m) throw new HttpError(401, 'not_a_siws_message')
  const address = m[1]
  if (!text.startsWith(`${issued.domain} wants you to sign in`)) throw new HttpError(401, 'wrong_domain')
  if (!text.includes(`Nonce: ${nonce}`)) throw new HttpError(401, 'nonce_mismatch')
  if (typeof body.address === 'string' && BASE58.test(body.address) && body.address !== address) {
    // The wallet signed with another account than the one the app thinks is connected: trust the signature.
    console.log('siws: wallet signed with a different account', body.address, address)
  }

  const publicKey = new Uint8Array(getBase58Encoder().encode(address))
  if (publicKey.length !== 32) throw new HttpError(400, 'bad_address')
  let ok = await ed25519Verify(publicKey, signature, signedMessage)
  if (!ok) {
    // Second opinion with the wallet-standard helper (same check, stricter field parsing).
    try {
      ok = verifySignIn({ ...issued, address }, { account: { address, chains: [], features: [], publicKey }, signature, signedMessage })
    } catch {}
  }
  if (!ok) throw new HttpError(401, 'signature_invalid')

  let mints: string[] = []
  let sgtChecked = true
  const devAllow = (env.SGT_DEV_ALLOWLIST ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  if (devAllow.includes(address)) {
    mints = ['DEV_ALLOWLIST']
  } else {
    sgtChecked = false
    for (const url of rpcUrls(env)) {
      try {
        const tokens = await Promise.race([
          getSeekerGenesisTokens(createSolanaRpc(url), toAddress(address)),
          new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), 8000)),
        ])
        mints = tokens.map((t) => String(t.mint))
        sgtChecked = true
        break
      } catch (e) {
        console.log(`sgt check failed on ${rpcHost(url)}:`, String((e as Error)?.message ?? e))
      }
    }
  }

  // Proving wallet control is enough for a session (judges sign in with no SOL and no Seeker).
  // If no RPC answered, sign-in still succeeds; the Seeker check is just reported as not done
  // (sgtChecked=false) and the app offers "Check again". An outage never reads as "no Seeker".
  const seeker = mints.length > 0
  const session = await signSession(env, address, seeker)
  return { address, seeker, sgtChecked, devices: mints.length, devAllowlisted: mints[0] === 'DEV_ALLOWLIST', session }
}

// ---- Minimal HMAC session token: base64url(payload).base64url(hmac) ----

async function hmacKey(env: Env) {
  return crypto.subtle.importKey('raw', new TextEncoder().encode(env.SESSION_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])
}
const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

async function signSession(env: Env, address: string, seeker: boolean) {
  const payload = new TextEncoder().encode(JSON.stringify({ a: address, s: seeker, exp: Math.floor(Date.now() / 1000) + SESSION_TTL_S }))
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', await hmacKey(env), payload))
  return `${b64url(payload)}.${b64url(sig)}`
}

export async function verifySession(req: Request, env: Env): Promise<{ address: string; seeker: boolean } | null> {
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!token || !token.includes('.')) return null
  const [p, s] = token.split('.')
  try {
    const payload = fromB64url(p)
    const ok = await crypto.subtle.verify('HMAC', await hmacKey(env), fromB64url(s), payload)
    if (!ok) return null
    const { a, s: seeker, exp } = JSON.parse(new TextDecoder().decode(payload))
    return exp > Date.now() / 1000 ? { address: a, seeker: !!seeker } : null
  } catch {
    return null
  }
}
