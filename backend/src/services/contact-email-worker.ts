import nodemailer from 'nodemailer';
import type { Environment } from '../config/env.js';
import { ContactMessage, type ContactMessageDocument } from '../models/contact-message.js';

const MAX_ATTEMPTS = 5;
const POLL_INTERVAL_MS = 15_000;
const LOCK_MS = 2 * 60_000;

export function isSmtpConfigured(env: Environment) {
  return Boolean(env.SMTP_HOST && env.SMTP_FROM_EMAIL);
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);
}

function emailHtml(message: ContactMessageDocument) {
  return `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#172033;line-height:1.6"><h2>New website contact message</h2><p><b>From:</b> ${escapeHtml(message.name)} &lt;${escapeHtml(message.email)}&gt;</p><p><b>Subject:</b> ${escapeHtml(message.subject)}</p><hr><p style="white-space:pre-wrap">${escapeHtml(message.message)}</p><hr><p style="color:#667085;font-size:12px">Saved in the 4K Visual protected Admin inbox.</p></body></html>`;
}

export function startContactEmailWorker(env: Environment) {
  if (!isSmtpConfigured(env)) return () => undefined;
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    ...(env.SMTP_USER ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } } : {}),
    pool: true,
    maxConnections: 2,
    maxMessages: 50,
  });
  let working = false;

  const processNext = async () => {
    if (working) return;
    working = true;
    try {
      const now = new Date();
      const message = await ContactMessage.findOneAndUpdate(
        {
          notificationAttempts: { $lt: MAX_ATTEMPTS },
          $or: [
            { notificationStatus: 'pending', notificationNextAttemptAt: { $lte: now } },
            { notificationStatus: 'sending', notificationLockedUntil: { $lte: now } },
          ],
        },
        {
          $set: { notificationStatus: 'sending', notificationLockedUntil: new Date(Date.now() + LOCK_MS) },
          $inc: { notificationAttempts: 1 },
          $unset: { notificationError: 1 },
        },
        { sort: { notificationNextAttemptAt: 1 }, new: true },
      );
      if (!message) return;
      try {
        const [firstRecipient, ...bcc] = message.notificationRecipients;
        if (!firstRecipient) throw new Error('No notification recipient is configured.');
        await transport.sendMail({
          from: env.SMTP_FROM_EMAIL,
          to: firstRecipient,
          ...(bcc.length ? { bcc } : {}),
          replyTo: message.email,
          subject: `[4K Visual Contact] ${message.subject}`,
          text: `New website contact message\n\nFrom: ${message.name} <${message.email}>\nSubject: ${message.subject}\n\n${message.message}`,
          html: emailHtml(message),
        });
        await ContactMessage.updateOne({ _id: message._id }, {
          $set: { notificationStatus: 'sent', notificationSentAt: new Date() },
          $unset: { notificationLockedUntil: 1, notificationNextAttemptAt: 1, notificationError: 1 },
        });
      } catch (error) {
        const finalAttempt = message.notificationAttempts >= MAX_ATTEMPTS;
        const delayMs = Math.min(30 * 60_000, 2 ** message.notificationAttempts * 60_000);
        const errorMessage = error instanceof Error ? error.message.slice(0, 500) : 'Unknown SMTP error';
        await ContactMessage.updateOne({ _id: message._id }, {
          $set: {
            notificationStatus: finalAttempt ? 'failed' : 'pending',
            notificationError: errorMessage,
            ...(!finalAttempt ? { notificationNextAttemptAt: new Date(Date.now() + delayMs) } : {}),
          },
          $unset: { notificationLockedUntil: 1, ...(finalAttempt ? { notificationNextAttemptAt: 1 } : {}) },
        });
      }
    } finally {
      working = false;
    }
  };

  void processNext();
  const timer = setInterval(() => void processNext(), POLL_INTERVAL_MS);
  timer.unref();
  return () => {
    clearInterval(timer);
    transport.close();
  };
}
