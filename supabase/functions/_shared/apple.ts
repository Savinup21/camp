// Sign in with Apple server calls: client secret (ES256 JWT), code → refresh token, revoke.
// Env: APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY (contents of the .p8), APPLE_CLIENT_ID (the app's bundle id).
import { importPKCS8, SignJWT } from 'npm:jose@5';

const APPLE = 'https://appleid.apple.com';

async function clientSecret(): Promise<string> {
  const key = await importPKCS8(Deno.env.get('APPLE_PRIVATE_KEY')!.replace(/\\n/g, '\n'), 'ES256');
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({})
    .setProtectedHeader({ alg: 'ES256', kid: Deno.env.get('APPLE_KEY_ID')! })
    .setIssuer(Deno.env.get('APPLE_TEAM_ID')!)
    .setSubject(Deno.env.get('APPLE_CLIENT_ID')!)
    .setAudience(APPLE)
    .setIssuedAt(now)
    .setExpirationTime(now + 300)
    .sign(key);
}

function form(body: Record<string, string>): URLSearchParams {
  return new URLSearchParams(body);
}

/** Exchange the one-time authorization code from the device for a long-lived refresh token. */
export async function exchangeCode(code: string): Promise<string | null> {
  const res = await fetch(`${APPLE}/auth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form({ client_id: Deno.env.get('APPLE_CLIENT_ID')!, client_secret: await clientSecret(), code, grant_type: 'authorization_code' }),
  });
  if (!res.ok) return null;
  const json = await res.json();
  return typeof json.refresh_token === 'string' ? json.refresh_token : null;
}

/** Revoke the user's Sign in with Apple authorization. */
export async function revoke(refreshToken: string): Promise<boolean> {
  const res = await fetch(`${APPLE}/auth/revoke`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form({ client_id: Deno.env.get('APPLE_CLIENT_ID')!, client_secret: await clientSecret(), token: refreshToken, token_type_hint: 'refresh_token' }),
  });
  return res.ok;
}
