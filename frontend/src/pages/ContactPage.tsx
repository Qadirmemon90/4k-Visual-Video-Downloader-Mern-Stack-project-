import { Mail, Send } from 'lucide-react';
import { useState } from 'react';
import { apiUrl } from '../api-url';
import { trackAnalyticsEvent } from '../analytics';

export function ContactPage() {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '', website: '' });
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setStatus('');
    try {
      const response = await fetch(apiUrl('/api/public/contact'), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(form),
      });
      const body = await response.json() as { error?: { message: string } };
      if (!response.ok) throw new Error(body.error?.message || 'Unable to send message.');
      trackAnalyticsEvent('contact_submit');
      setStatus('Message received. We’ll review it from the admin inbox.');
      setForm({ name: '', email: '', subject: '', message: '', website: '' });
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Unable to send message.');
    } finally {
      setBusy(false);
    }
  }

  return <section className="inner-page contact-page">
    <span className="kicker">CONTACT 4K VISUAL</span><h1>How can we help?</h1>
    <p className="lead">Questions, rights-holder requests, and support messages go directly to the protected admin inbox.</p>
    <form className="contact-form" onSubmit={submit}>
      <div className="contact-form-head"><Mail/><div><h2>Send a message</h2><p>All fields are required.</p></div></div>
      <div className="form-grid">
        <label>Name<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required/></label>
        <label>Email<input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required/></label>
      </div>
      <label>Subject<input value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} required/></label>
      <label>Message<textarea rows={7} value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} required/></label>
      <label className="honeypot" aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={(event) => setForm({ ...form, website: event.target.value })}/></label>
      {status && <div className="notice">{status}</div>}
      <button className="primary-button" disabled={busy}><Send/>{busy ? 'Sending…' : 'Send message'}</button>
    </form>
  </section>;
}
