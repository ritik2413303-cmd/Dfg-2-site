import nodemailer from "nodemailer";

export async function sendMail(params: {
  to: string | string[];
  subject: string;
  text: string;
  html?: string;
}) {
  const user = process.env.GMAIL_USER || "";
  const pass = process.env.GMAIL_APP_PASSWORD || "";
  if (!user || !pass) throw new Error("Gmail SMTP credentials are missing.");

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
  });

  await transporter.sendMail({
    from: `"Life of Knight" <${user}>`,
    replyTo: user,
    to: Array.isArray(params.to) ? params.to.join(", ") : params.to,
    subject: params.subject,
    text: params.text,
    ...(params.html ? { html: params.html } : {}),
  });
}
