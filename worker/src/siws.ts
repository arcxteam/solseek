import { getSeekerGenesisTokens } from '@solana-mobile/skr-genesis-token'
import { address as toAddress, createSolanaRpc, getBase58Encoder } from '@solana/kit'
import { verifySignIn } from '@solana/wallet-standard-util'
import { BASE58, type Env, HttpError } from './env'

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
  signature: number[]
  signedMessage: number[]
}

/** Steps 3-5 (server): verify SIWS against the address, then check that same address for an SGT. */
export async function verifySeeker(env: Env, body: VerifyBody) {
  const { address, nonce, signature, signedMessage } = body ?? ({} as VerifyBody)
  if (typeof address !== 'string' || !BASE58.test(address)) throw new HttpError(400, 'bad_address')
  if (!Array.isArray(signature) || signature.length !== 64) throw new HttpError(400, 'bad_signature')
  if (!Array.isArray(signedMessage)) throw new HttpError(400, 'bad_message')
  if (typeof nonce !== 'string') throw new HttpError(400, 'bad_nonce')

  // KV is not atomic: get-then-delete narrows but does not close the replay window.
  // For production, move nonces to a Durable Object.
  const stored = await env.NONCES.get(nonce)
  if (!stored) throw new HttpError(401, 'nonce_invalid_or_used')
  await env.NONCES.delete(nonce)
  const issued = JSON.parse(stored)

  const publicKey = getBase58Encoder().encode(address)
  if (publicKey.length !== 32) throw new HttpError(400, 'bad_address')
  const ok = verifySignIn(
    { ...issued, address },
    {
      account: { address, chains: [], features: [], publicKey: new Uint8Array(publicKey) },
      signature: new Uint8Array(signature),
      signedMessage: new Uint8Array(signedMessage),
    },
  )
  if (!ok) throw new HttpError(401, 'signature_invalid')

  let mints: string[] = []
  const devAllow = (env.SGT_DEV_ALLOWLIST ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  if (devAllow.includes(address)) {
    mints = ['DEV_ALLOWLIST']
  } else {
    try {
      const rpc = createSolanaRpc(env.SOLANA_MAINNET_RPC_URL)
      const tokens = await getSeekerGenesisTokens(rpc, toAddress(address))
      mints = tokens.map((t) => String(t.mint))
    } catch {
      // An RPC outage must not read as "you don't own a Seeker".
      throw new HttpError(503, 'rpc_unavailable')
    }
  }

  // Everyone who proves wallet control gets a session (judges can sign in with no SOL and no Seeker).
  // The seeker flag inside the signed token is what unlocks Seeker-only data.
  const seeker = mints.length > 0
  const session = await signSession(env, address, seeker)
  return { address, seeker, devices: mints.length, devAllowlisted: mints[0] === 'DEV_ALLOWLIST', session }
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
