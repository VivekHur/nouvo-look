import { escapeHtml } from "./mailer";

/** Shared look for all emails (inline styles for email clients). */
export function emailLayout(locale: string, inner: string, footer: string) {
  return `<!doctype html><html lang="${locale}"><body style="margin:0;background:#fdf7f7;font-family:Helvetica,Arial,sans-serif;color:#2b2326">
<div style="max-width:560px;margin:0 auto;padding:24px 16px">
  <p style="font-family:Georgia,serif;font-size:28px;margin:0 0 16px">Nouvo Look</p>
  <div style="background:#fff;border-radius:16px;padding:24px">${inner}</div>
  <p style="text-align:center;color:#7a6d71;font-size:12px;margin:16px 0">${escapeHtml(footer)}</p>
</div></body></html>`;
}

export const emailButton = (href: string, label: string) =>
  `<p style="text-align:center;margin:24px 0 8px"><a href="${escapeHtml(href)}" style="background:#2b2326;color:#fff;text-decoration:none;padding:12px 24px;border-radius:999px;display:inline-block">${escapeHtml(label)}</a></p>`;

export const emailQuote = (text: string) =>
  `<blockquote style="margin:16px 0;padding:12px 16px;background:#f9eceb;border-radius:12px;white-space:pre-line">${escapeHtml(text)}</blockquote>`;

export const emailP = (text: string, style = "") => `<p style="margin:0 0 12px;${style}">${escapeHtml(text)}</p>`;

export const appUrl = () => (process.env.APP_URL || "http://localhost:3001").replace(/\/$/, "");
