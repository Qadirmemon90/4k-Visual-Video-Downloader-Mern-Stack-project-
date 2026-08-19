import { Eye, EyeOff, LockKeyhole, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { useAdminAuth } from './AdminAuth';

export function AdminLoginPage() {
  const auth = useAdminAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  if (!auth.loading && auth.admin) return <Navigate to="/admin" replace/>;

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try { await auth.login(email, password); navigate('/admin'); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to sign in.'); }
    finally { setBusy(false); }
  }

  return <main className="admin-login-shell"><section className="admin-login-brand"><div className="admin-logo"><img src="/logo.svg" alt=""/></div><span>4K VISUAL CONTROL CENTER</span><h1>Everything under control.</h1><p>Manage downloads, content, SEO, providers, ads, security, and the installable website from one protected workspace.</p><div className="login-security"><ShieldCheck/><div><b>Server-side security</b><span>HttpOnly session · CSRF protection · audit logging</span></div></div></section><section className="admin-login-panel"><form onSubmit={submit}><div className="login-lock"><LockKeyhole/></div><span className="kicker">SUPER ADMIN</span><h2>Welcome back</h2><p>Sign in to manage 4K Visual.</p><label>Email address<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required/></label><label>Password<div className="password-field"><input type={visible ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required/><button type="button" onClick={() => setVisible(!visible)} aria-label="Toggle password visibility">{visible ? <EyeOff/> : <Eye/>}</button></div></label>{error && <div className="admin-error" role="alert">{error}</div>}<button className="primary-button" disabled={busy}>{busy ? 'Signing in…' : 'Sign in securely'}</button><small>Login is limited and monitored. There is no public registration.</small></form></section></main>;
}
