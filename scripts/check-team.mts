// Checks team access (owner, invite links, Manager/Staff, removing members) with a made-up bot token.
// Run: node scripts/check-team.mts
import { createHash, createHmac } from 'node:crypto';
import worker from '../worker/index.ts';

const TOKEN = '123456789:TEST-not-a-real-token';
const store = new Map<string, string>();
const USERS = {
  get: async (k: string) => store.get(k) ?? null,
  put: async (k: string, v: string) => void store.set(k, v),
  delete: async (k: string) => void store.delete(k),
  list: async ({ prefix }: { prefix: string }) => ({ keys: [...store.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }),
};
const env = { TELEGRAM_BOT_TOKEN: TOKEN, ASSETS: { fetch: async () => new Response('asset') }, USERS };

let fail = 0;
const ok = (name: string, cond: boolean, got?: unknown) => {
  if (!cond) fail++;
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${cond || got === undefined ? '' : `  (got ${JSON.stringify(got)})`}`);
};
const call = (path: string, init?: RequestInit) => worker.fetch(new Request(`https://onesolar.test${path}`, init), env as never);

function signed(id: number, first_name: string) {
  const data: Record<string, string | number> = { id, first_name, auth_date: Math.floor(Date.now() / 1000) };
  const check = Object.keys(data).sort().map((k) => `${k}=${data[k]}`).join('\n');
  const secret = createHash('sha256').update(TOKEN).digest();
  return { ...data, hash: createHmac('sha256', secret).update(check).digest('hex') };
}
async function signIn(id: number, name: string) {
  const r = await call('/api/auth/telegram', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(signed(id, name)) });
  return { cookie: (r.headers.get('set-cookie') ?? '').split(';')[0], body: (await r.json()) as { role: string | null; team: boolean } };
}
const as = (cookie: string, path: string, init: RequestInit = {}) =>
  call(path, { ...init, headers: { cookie, 'content-type': 'application/json', ...(init.headers ?? {}) } });
const post = (cookie: string, path: string, body: unknown) => as(cookie, path, { method: 'POST', body: JSON.stringify(body) });
const tokenOf = (url: string) => new URL(url).searchParams.get('invite') ?? '';

// Before an owner is set, the app stays open as before.
const open = await signIn(1, 'Owner');
ok('without an owner, everyone may use the app', open.body.role === 'STAFF' && open.body.team === false, open.body);

store.set('team:owner', '1');
const owner = await signIn(1, 'Owner');
ok('the owner signs in as OWNER', owner.body.role === 'OWNER' && owner.body.team === true, owner.body);

const stranger = await signIn(2, 'Stranger');
ok('a stranger is signed in but not on the team', stranger.body.role === null, stranger.body);
ok('a stranger cannot see the team', (await as(stranger.cookie, '/api/team/members')).status === 403);
ok('a stranger cannot create invites', (await post(stranger.cookie, '/api/team/invites', { role: 'MANAGER' })).status === 403);

const inv = await post(owner.cookie, '/api/team/invites', { role: 'STAFF' });
const staffUrl = ((await inv.json()) as { url: string }).url;
ok('the owner creates an invite link', inv.status === 201 && staffUrl.startsWith('https://onesolar.test/?invite='));
ok('only a hash of the invite is stored', ![...store.keys()].some((k) => k.includes(tokenOf(staffUrl))));
ok('bad role is refused', (await post(owner.cookie, '/api/team/invites', { role: 'OWNER' })).status === 400);

const join = await post(stranger.cookie, '/api/invites/accept', { token: tokenOf(staffUrl) });
ok('opening the link joins as Staff', join.status === 200 && ((await join.json()) as { role: string }).role === 'STAFF');
ok('the link works only once', (await post(stranger.cookie, '/api/invites/accept', { token: tokenOf(staffUrl) })).status === 410);
ok('a made-up link is refused', (await post(stranger.cookie, '/api/invites/accept', { token: 'x'.repeat(32) })).status === 410);
ok('the new member is Staff on sign-in', (await signIn(2, 'Stranger')).body.role === 'STAFF');
ok('staff can see the team', (await as(stranger.cookie, '/api/team/members')).status === 200);
ok('staff cannot create invites', (await post(stranger.cookie, '/api/team/invites', { role: 'STAFF' })).status === 403);
ok('staff cannot remove people', (await as(stranger.cookie, '/api/team/members/1', { method: 'DELETE' })).status === 403);

const mgrUrl = ((await (await post(owner.cookie, '/api/team/invites', { role: 'MANAGER' })).json()) as { url: string }).url;
const third = await signIn(3, 'Manager');
await post(third.cookie, '/api/invites/accept', { token: tokenOf(mgrUrl) });
const list = ((await (await as(owner.cookie, '/api/team/members')).json()) as { members: { id: number; role: string }[] }).members;
ok('team list: owner first, then manager, then staff', list.map((m) => m.role).join() === 'OWNER,MANAGER,STAFF', list);
ok('a manager cannot invite', (await post(third.cookie, '/api/team/invites', { role: 'STAFF' })).status === 403);

const expired = await post(owner.cookie, '/api/team/invites', { role: 'STAFF' });
const expiredTok = tokenOf(((await expired.json()) as { url: string }).url);
for (const [k, v] of store) if (k.startsWith('invite:')) store.set(k, JSON.stringify({ ...JSON.parse(v), expires: Date.now() - 1 }));
ok('an expired link is refused', (await post((await signIn(4, 'Late')).cookie, '/api/invites/accept', { token: expiredTok })).status === 410);

ok('the owner cannot remove themself', (await as(owner.cookie, '/api/team/members/1', { method: 'DELETE' })).status === 400);
ok('the owner removes a member', (await as(owner.cookie, '/api/team/members/2', { method: 'DELETE' })).status === 200);
ok('a removed member loses access', (await signIn(2, 'Stranger')).body.role === null);
ok('a removed member is off the list', !((await (await as(owner.cookie, '/api/team/members')).json()) as { members: { id: number }[] }).members.some((m) => m.id === 2));
ok('/api/me reports the role', ((await (await as(third.cookie, '/api/me')).json()) as { role: string }).role === 'MANAGER');
ok('team routes need sign-in', (await call('/api/team/members')).status === 401);

if (fail) { console.log(`\n${fail} team check(s) failed`); process.exit(1); }
console.log('\nAll team checks passed');
