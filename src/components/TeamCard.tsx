'use client';
// Settings → Team, the same way as Room rental: everyone sees the team; the owner creates
// single-use invite links (Manager or Staff, valid 7 days) and removes members.
import { useCallback, useEffect, useState } from 'react';
import { Role, useAuth } from '@/lib/auth';
import { useT } from '@/lib/i18n';

interface Member { id: number; name: string; username?: string; photo?: string; role: Role }

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { credentials: 'same-origin', cache: 'no-store', ...init });
  const data = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw new Error(data.error ?? `HTTP ${r.status}`);
  return data;
}

export function TeamCard() {
  const { t } = useT();
  const { user, role } = useAuth();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [error, setError] = useState('');
  const [inviteRole, setInviteRole] = useState<'STAFF' | 'MANAGER'>('STAFF');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const isOwner = role === 'OWNER';
  const roleName = (r: Role) => ({ OWNER: t.roleOwner, MANAGER: t.roleManager, STAFF: t.roleStaff })[r];

  const load = useCallback(() => {
    call<{ members: Member[] }>('/api/team/members').then((d) => setMembers(d.members)).catch((e) => setError((e as Error).message));
  }, []);
  useEffect(() => { load(); }, [load]);

  const invite = async () => {
    setBusy(true); setError(''); setCopied(false);
    try {
      const d = await call<{ url: string }>('/api/team/invites', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ role: inviteRole }),
      });
      setUrl(d.url);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); } catch { setCopied(false); }
  };

  const share = async () => {
    try { await navigator.share({ title: 'ONE SOLAR', text: t.inviteShareText, url }); } catch {}
  };

  const remove = async (m: Member) => {
    if (!confirm(t.removeConfirm(m.name))) return;
    try {
      await call(`/api/team/members/${m.id}`, { method: 'DELETE' });
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <div className="card">
      <h2>{t.team}</h2>
      <ul className="team-list">
        {members === null && !error && <li className="muted small">…</li>}
        {members?.map((m) => (
          <li key={m.id}>
            {m.photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={m.photo} alt="" width={32} height={32} referrerPolicy="no-referrer" />
            ) : (
              <span className="team-avatar">{m.name.slice(0, 1).toUpperCase()}</span>
            )}
            <span className="team-name">
              <b>{m.name}{m.id === user?.id ? ` (${t.you})` : ''}</b>
              {m.username && <span className="muted small">@{m.username}</span>}
            </span>
            <span className={`role-badge role-${m.role.toLowerCase()}`}>{roleName(m.role)}</span>
            {isOwner && m.role !== 'OWNER' && (
              <button type="button" className="link-btn danger" onClick={() => remove(m)}>{t.remove}</button>
            )}
          </li>
        ))}
      </ul>

      {isOwner && (
        <div className="invite-box">
          <div className="invite-row">
            <label>{t.inviteA}
              <select value={inviteRole} onChange={(e) => { setInviteRole(e.target.value as 'STAFF' | 'MANAGER'); setUrl(''); }}>
                <option value="STAFF">{t.roleStaff}</option>
                <option value="MANAGER">{t.roleManager}</option>
              </select>
            </label>
            <button className="btn" type="button" onClick={invite} disabled={busy}>{t.createInvite}</button>
          </div>
          {url && (
            <div className="invite-link">
              <code>{url}</code>
              <button className="btn btn-ghost btn-small" type="button" onClick={copy}>{copied ? t.copied : t.copy}</button>
              {'share' in navigator && <button className="btn btn-ghost btn-small" type="button" onClick={share}>{t.share}</button>}
            </div>
          )}
          <p className="small muted" style={{ margin: 0 }}>{t.inviteNote}</p>
        </div>
      )}
      {!isOwner && <p className="small muted" style={{ margin: '8px 0 0' }}>{t.teamAskOwner}</p>}
      {error && <p className="small bad-text" style={{ margin: '8px 0 0' }}>{error}</p>}
    </div>
  );
}
