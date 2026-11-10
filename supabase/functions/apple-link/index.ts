// Called right after Sign in with Apple with the one-time authorization code. Stores the refresh token
// server-side so deleting the account can revoke it. Never returns the token.
import { exchangeCode } from '../_shared/apple.ts';
import { admin, callerId, cors, json } from '../_shared/auth.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const userId = await callerId(req);
  if (!userId) return json({ error: 'unauthorized' }, 401);
  const { code } = await req.json().catch(() => ({ code: null }));
  if (typeof code !== 'string' || code.length === 0 || code.length > 2048) return json({ error: 'bad_request' }, 400);

  const refreshToken = await exchangeCode(code);
  if (!refreshToken) return json({ error: 'apple_exchange_failed' }, 502);
  const { error } = await admin().from('apple_tokens')
    .upsert({ user_id: userId, refresh_token: refreshToken, updated_at: new Date().toISOString() });
  if (error) return json({ error: 'store_failed' }, 500);
  return json({ linked: true });
});
