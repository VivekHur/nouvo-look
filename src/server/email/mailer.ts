import nodemailer, { type Transporter } from "nodemailer";

/**
 * Sends email over SMTP. In development everything goes to Mailpit
 * (http://localhost:8026), so no real email ever leaves the machine.
 */
let transport: Transporter | undefined;

/** Emails are sent only when an SMTP server is configured (SMTP_HOST). */
export function emailEnabled() {
  return !!process.env.SMTP_HOST?.trim();
}

function getTransport() {
  transport ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 1025),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD ?? "" } : undefined,
    connectionTimeout: 5_000,
    greetingTimeout: 5_000,
    socketTimeout: 10_000,
  });
  return transport;
}

export type Mail = {
  to: string;
  subject: string;
  html: string;
  text: string;
  attachments?: { filename: string; content: Buffer; cid?: string; contentType?: string }[];
};

export async function sendMail(mail: Mail) {
  if (!emailEnabled()) {
    console.info(`[email] Skipped (no SMTP_HOST configured): "${mail.subject}" to ${mail.to}`);
    return;
  }
  await getTransport().sendMail({ from: process.env.MAIL_FROM || "Nouvo Look <hello@nouvolook.local>", ...mail });
}

export function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
