// ONE SOLAR Worker: serves the static app and a small /api for Telegram sign-in.
//
// Setup (once):
//   1. In Telegram, @BotFather → /newbot, then /setdomain → onesolar.1dev.biz
//   2. npx wrangler secret put TELEGRAM_BOT_TOKEN   (paste the bot token)
//   3. npm run deploy
// Without TELEGRAM_BOT_TOKEN the app runs with sign-in switched off.
//
// Team access (like Room rental): once an owner is set, only team members can use the app.
//   Set the owner once:  npx wrangler kv key put team:owner <telegram id> --binding USERS --remote
//   The owner then creates single-use invite links (Manager or Staff) in Settings → Team.
//   Without team:owner, anyone who signs in with Telegram can use the app.

interface KV {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
  list(opts: { prefix: string; cursor?: string }): Promise<{ keys: { name: string }[]; list_complete: boolean; cursor?: string }>;
}

export type Role = 'OWNER' | 'MANAGER' | 'STAFF';

interface UserRecord extends SessionUser {
  registered: string;
  lastLogin: string;
  logins: number;
  /** Set while the person is on the team. */
  role?: Role;
  joined?: string;
  invitedBy?: number;
}

const INVITE_DAYS = 7;

interface Env {
  ASSETS: { fetch(req: Request): Promise<Response> };
  TELEGRAM_BOT_TOKEN?: string;
  /** Optional: registered users, one key per Telegram id. */
  USERS?: KV;
}

interface SessionUser {
  id: number;
  name: string;
  username?: string;
  photo?: string;
}

const COOKIE = 'os_session';
const SESSION_DAYS = 60;
const AUTH_MAX_AGE = 24 * 3600; // Telegram auth data older than this is refused

const enc = new TextEncoder();

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const unb64url = (s: string) => {
  const b = s.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(b + '='.repeat((4 - (b.length % 4)) % 4)), (c) => c.charCodeAt(0));
};

async function hmac(keyBytes: ArrayBuffer, data: string) {
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', key, enc.encode(data));
}

/** Constant-time comparison of two equal-length strings. */
function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** https://core.telegram.org/widgets/login#checking-authorization */
async function verifyTelegram(data: Record<string, unknown>, token: string) {
  const hash = typeof data.hash === 'string' ? data.hash : '';
  const check = Object.keys(data)
    .filter((k) => k !== 'hash' && data[k] != null)
    .sort()
    .map((k) => `${k}=${data[k]}`)
    .join('\n');
  const secret = await crypto.subtle.digest('SHA-256', enc.encode(token));
  const ok = same(hex(await hmac(secret, check)), hash.toLowerCase());
  const fresh = Number(data.auth_date) > Date.now() / 1000 - AUTH_MAX_AGE;
  return ok && fresh;
}

const sessionKey = (token: string) => crypto.subtle.digest('SHA-256', enc.encode(`onesolar-session:${token}`));

async function makeSession(user: SessionUser, token: string) {
  const body = b64url(enc.encode(JSON.stringify({ ...user, exp: Math.floor(Date.now() / 1000) + SESSION_DAYS * 86400 })));
  const sig = b64url(new Uint8Array(await hmac(await sessionKey(token), body)));
  return `${body}.${sig}`;
}

async function readSession(req: Request, token: string): Promise<SessionUser | null> {
  const cookie = req.headers.get('cookie') ?? '';
  const m = cookie.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!m) return null;
  const [body, sig] = m[1].split('.');
  if (!body || !sig) return null;
  const want = b64url(new Uint8Array(await hmac(await sessionKey(token), body)));
  if (!same(want, sig)) return null;
  try {
    const v = JSON.parse(new TextDecoder().decode(unb64url(body)));
    if (typeof v.exp !== 'number' || v.exp < Date.now() / 1000) return null;
    return { id: v.id, name: v.name, username: v.username, photo: v.photo };
  } catch {
    return null;
  }
}

const cookieHeader = (value: string, maxAge: number) =>
  `${COOKIE}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;

/**
 * Follows a short Google Maps share link (maps.app.goo.gl/…) and returns where it leads, so the app can read
 * the coordinates. Browsers cannot do this themselves (cross-site). Only Google hosts are ever fetched.
 */
const SHORT_HOSTS = new Set(['maps.app.goo.gl', 'goo.gl']);
const googleHost = (h: string) => SHORT_HOSTS.has(h) || /^(?:www\.|maps\.)?google\.[a-z]{2,3}(?:\.[a-z]{2})?$/.test(h);

async function resolveMapLink(raw: string): Promise<Response> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return json({ error: 'Not a link' }, 400);
  }
  if (url.protocol !== 'https:' || !SHORT_HOSTS.has(url.hostname) || (url.hostname === 'goo.gl' && !url.pathname.startsWith('/maps'))) {
    return json({ error: 'Only Google Maps share links are supported' }, 400);
  }
  for (let hop = 0; hop < 5; hop++) {
    const r = await fetch(url.toString(), { redirect: 'manual', headers: { 'user-agent': 'Mozilla/5.0 (compatible; ONE SOLAR)' } });
    const loc = r.headers.get('location');
    if (!loc || r.status < 300 || r.status > 399) break;
    const next = new URL(loc, url);
    if (next.protocol !== 'https:' || !googleHost(next.hostname)) break;
    url = next;
    if (!SHORT_HOSTS.has(url.hostname)) break; // reached the full google.com/maps link
  }
  return json({ url: url.toString() }, 200, { 'cache-control': 'public, max-age=86400' });
}

// ---- Team access ----

const userKey = (id: number | string) => `user:${id}`;

async function readUser(env: Env, id: number | string): Promise<UserRecord | null> {
  return env.USERS ? (JSON.parse((await env.USERS.get(userKey(id))) ?? 'null') as UserRecord | null) : null;
}

/** The owner's Telegram id, or null when team access is off (anyone may sign in). */
const ownerId = async (env: Env) => (env.USERS ? ((await env.USERS.get('team:owner'))?.trim() || null) : null);

/** This person's role, or null when they are not on the team. Everyone counts as STAFF while team access is off. */
async function roleOf(env: Env, id: number, owner?: string | null): Promise<Role | null> {
  const o = owner === undefined ? await ownerId(env) : owner;
  if (!o) return 'STAFF';
  if (String(id) === o) return 'OWNER';
  return (await readUser(env, id))?.role ?? null;
}

const randomToken = () => b64url(crypto.getRandomValues(new Uint8Array(24)));
const sha256Hex = async (s: string) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));

async function access(env: Env, user: SessionUser) {
  const owner = await ownerId(env);
  return { user, role: await roleOf(env, user.id, owner), team: !!owner };
}

async function teamApi(req: Request, env: Env, path: string, me: SessionUser): Promise<Response> {
  if (!env.USERS) return json({ error: 'Team storage is not configured' }, 404);
  const kv = env.USERS;
  const owner = await ownerId(env);
  const myRole = await roleOf(env, me.id, owner);

  // Accepting an invite only needs a signed-in Telegram user, not a team member.
  if (path === '/api/invites/accept' && req.method === 'POST') {
    let token = '';
    try { token = String(((await req.json()) as { token?: unknown }).token ?? ''); } catch {}
    if (token.length < 10) return json({ error: 'Bad invite link' }, 400);
    const key = `invite:${await sha256Hex(token)}`;
    const inv = JSON.parse((await kv.get(key)) ?? 'null') as { role: Role; invitedBy: number; expires: number } | null;
    if (!inv || inv.expires < Date.now()) return json({ error: 'This invite link has expired or was already used' }, 410);
    await kv.delete(key); // single use
    if (myRole === 'OWNER') return json({ ok: true, role: myRole });
    const rec = (await readUser(env, me.id)) ?? { ...me, registered: new Date().toISOString(), lastLogin: new Date().toISOString(), logins: 1 };
    // Joining never lowers a role the person already has.
    const role: Role = rec.role === 'MANAGER' || inv.role === 'MANAGER' ? 'MANAGER' : 'STAFF';
    await kv.put(userKey(me.id), JSON.stringify({ ...rec, role, joined: rec.joined ?? new Date().toISOString(), invitedBy: inv.invitedBy }));
    return json({ ok: true, role });
  }

  if (!myRole) return json({ error: 'You are not on the team' }, 403);

  if (path === '/api/team/members' && req.method === 'GET') {
    const members: (SessionUser & { role: Role; joined?: string })[] = [];
    let cursor: string | undefined;
    do {
      const page = await kv.list({ prefix: 'user:', cursor });
      for (const k of page.keys) {
        const u = JSON.parse((await kv.get(k.name)) ?? 'null') as UserRecord | null;
        if (!u) continue;
        const role = String(u.id) === owner ? 'OWNER' : u.role;
        if (role) members.push({ id: u.id, name: u.name, username: u.username, photo: u.photo, role, joined: u.joined ?? u.registered });
      }
      cursor = page.list_complete ? undefined : page.cursor;
    } while (cursor);
    const rank = { OWNER: 0, MANAGER: 1, STAFF: 2 };
    members.sort((a, b) => rank[a.role] - rank[b.role] || String(a.joined).localeCompare(String(b.joined)));
    return json({ members, team: !!owner });
  }

  // Inviting and removing people is for the owner only.
  if (myRole !== 'OWNER') return json({ error: 'Only the owner can do this' }, 403);

  if (path === '/api/team/invites' && req.method === 'POST') {
    let role: unknown;
    try { role = ((await req.json()) as { role?: unknown }).role; } catch {}
    if (role !== 'MANAGER' && role !== 'STAFF') return json({ error: 'Role must be MANAGER or STAFF' }, 400);
    const token = randomToken();
    await kv.put(
      `invite:${await sha256Hex(token)}`,
      JSON.stringify({ role, invitedBy: me.id, expires: Date.now() + INVITE_DAYS * 86400_000 }),
      { expirationTtl: INVITE_DAYS * 86400 },
    );
    return json({ url: `${new URL(req.url).origin}/?invite=${token}` }, 201);
  }

  const m = path.match(/^\/api\/team\/members\/(\d+)$/);
  if (m && req.method === 'DELETE') {
    if (m[1] === String(me.id)) return json({ error: 'You cannot remove yourself' }, 400);
    if (m[1] === owner) return json({ error: 'The owner cannot be removed' }, 400);
    const rec = await readUser(env, m[1]);
    if (!rec?.role) return json({ error: 'Member not found' }, 404);
    delete rec.role;
    delete rec.joined;
    await kv.put(userKey(m[1]), JSON.stringify(rec));
    return json({ ok: true });
  }

  return json({ error: 'Not found' }, 404);
}

async function api(req: Request, env: Env, path: string): Promise<Response> {
  const token = env.TELEGRAM_BOT_TOKEN?.trim();

  if (path === '/api/config') {
    // The bot id (the part before ":") is public; the rest of the token is secret.
    return json({ botId: token ? token.split(':')[0] : null });
  }
  if (path === '/api/maplink') return resolveMapLink(new URL(req.url).searchParams.get('u') ?? '');

  if (!token) return json({ error: 'Sign-in is not configured' }, 404);

  if (path === '/api/auth/telegram' && req.method === 'POST') {
    let data: Record<string, unknown>;
    try {
      data = (await req.json()) as Record<string, unknown>;
    } catch {
      return json({ error: 'Bad request' }, 400);
    }
    if (!(await verifyTelegram(data, token))) return json({ error: 'Telegram signature check failed' }, 401);
    const user: SessionUser = {
      id: Number(data.id),
      name: [data.first_name, data.last_name].filter(Boolean).join(' ') || String(data.username ?? data.id),
      username: typeof data.username === 'string' ? data.username : undefined,
      photo: typeof data.photo_url === 'string' ? data.photo_url : undefined,
    };
    if (env.USERS) {
      const prev = await readUser(env, user.id);
      const now = new Date().toISOString();
      await env.USERS.put(userKey(user.id), JSON.stringify({ ...prev, ...user, registered: prev?.registered ?? now, lastLogin: now, logins: (prev?.logins ?? 0) + 1 }));
    }
    return json(await access(env, user), 200, { 'set-cookie': cookieHeader(await makeSession(user, token), SESSION_DAYS * 86400) });
  }

  if (path === '/api/logout' && req.method === 'POST') {
    return json({ ok: true }, 200, { 'set-cookie': cookieHeader('', 0) });
  }

  const me = await readSession(req, token);
  if (!me) return json({ error: 'Not signed in' }, 401);

  if (path === '/api/me') return json(await access(env, me));
  if (path.startsWith('/api/team/') || path.startsWith('/api/invites/')) return teamApi(req, env, path, me);

  return json({ error: 'Not found' }, 404);
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/api/')) return api(req, env, url.pathname);
    return env.ASSETS.fetch(req);
  },
};
