/**
 * Отправка писем. Пока RESEND_API_KEY не задан — письмо печатается в лог сервера
 * (локально видно в терминале dev-сервера). Ссылки не попадают в ответы клиенту.
 */
export async function sendMail(msg: { to: string; subject: string; text: string }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.info(`[mail] → ${msg.to} · ${msg.subject}\n${msg.text}`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.MAIL_FROM ?? "Velanto <onboarding@resend.dev>", to: msg.to, subject: msg.subject, text: msg.text }),
  });
  // Без своего домена Resend отвечает 403 на любой адрес, кроме почты владельца аккаунта.
  if (!res.ok) console.error("[mail] ошибка отправки", res.status, (await res.text().catch(() => "")).slice(0, 200));
}
