'use client';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';

async function post(path: string, body: unknown) {
  const r = await fetch('/api' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Something went wrong. Please try again.');
  return j;
}

export default function ResetForm() {
  const token = useSearchParams().get('token');
  const [msg, setMsg] = useState<{ t: string; ok?: boolean }>({ t: '' });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<null | { admin: boolean }>(null);
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => { first.current?.focus(); }, []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (!token) {
      setBusy(true);
      try { const r = await post('/auth/forgot', { email: String(f.get('email') || '').trim() }); setMsg({ t: r.message + ' Check your inbox, and your spam folder.', ok: true }); }
      catch (err) { setMsg({ t: (err as Error).message }); }
      finally { setBusy(false); }
      return;
    }
    if (f.get('password') !== f.get('again')) { setMsg({ t: 'The two passwords do not match.' }); return; }
    setBusy(true);
    try {
      const r = await post('/auth/reset', { token, password: f.get('password') });
      localStorage.setItem('ambaraToken', r.token); localStorage.setItem('ambaraUser', JSON.stringify(r.user));
      if (r.user.role === 'admin') localStorage.setItem('ambaraAdminToken', r.token);
      setDone({ admin: r.user.role === 'admin' }); setMsg({ t: '' });
      history.replaceState(history.state, '', '/reset');
    } catch (err) { setMsg({ t: (err as Error).message }); setBusy(false); }
  }

  return (
    <form className="rbox" noValidate onSubmit={onSubmit}>
      <a className="wm" href="/"><b>AMBARA</b><small>अम्बर</small></a>
      {done ? (
        <div>
          <h1>Password updated</h1><p>You are signed in.</p>
          <p style={{ marginTop: 14, display: 'flex', gap: 16 }}>{done.admin && <a href="/admin">Open the admin panel</a>}<a href="/account">Go to my account</a><a href="/">Go to the shop</a></p>
        </div>
      ) : !token ? (
        <div style={{ display: 'grid', gap: 14 }}>
          <h1>Forgot your password?</h1>
          <p>Enter the email you shop with. We will send you a link to choose a new one.</p>
          <label>Email<input ref={first} name="email" type="email" autoComplete="email" required /></label>
          <button type="submit" disabled={busy}>Send reset link</button>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 14 }}>
          <h1>Choose a new password</h1>
          <p>At least 8 characters.</p>
          <label>New password<input ref={first} name="password" type="password" autoComplete="new-password" minLength={8} required /></label>
          <label>Type it again<input name="again" type="password" autoComplete="new-password" required /></label>
          <button type="submit" disabled={busy}>Save new password</button>
        </div>
      )}
      <p className={'msg' + (msg.ok ? ' ok' : '')} role="status">{msg.t}</p>
      <a href="/">← Back to the shop</a>
    </form>
  );
}
