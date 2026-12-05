import nodemailer from 'nodemailer';

// SMTP_URL like smtp://user:pass@host:587. Locally docker compose points it at Mailpit (http://localhost:8025).
const transport = process.env.SMTP_URL ? nodemailer.createTransport(process.env.SMTP_URL) : null;
const FROM = process.env.MAIL_FROM || 'Ambara <care@ambara.example>';

export async function sendMail({ to, subject, text, html }) {
  if (!transport) {
    console.log(`[mail disabled] To: ${to}\nSubject: ${subject}\n${text}`);
    return;
  }
  await transport.sendMail({ from: FROM, to, subject, text, html });
}
