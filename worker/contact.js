/**
 * stuko.dev /api/contact — Cloudflare Worker
 *
 * Forwards a portfolio contact request to contact@stuko.dev through Resend and
 * sends a short acknowledgement to the sender. The API key never reaches the
 * browser; it exists only as the RESEND_API_KEY Worker secret.
 *
 * Secret: RESEND_API_KEY
 * Route:  stuko.dev/api/*  (POST only; same-origin from the portfolio form)
 */
const TO = 'contact@stuko.dev';
const FROM = 'Stuko Contact <contact@stuko.dev>';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_LEN = { email: 254, phone: 40, message: 5000, budget: 60 };

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    },
  });

/** Escape the five characters that can break out of an HTML text node. */
function esc(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export default {
  async fetch(request, env, ctx) {
    if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: 'invalid_json' }, 400);
    }

    // Honeypot: bots fill the hidden field; pretend success and stop here.
    if (body?.website) return json({ ok: true });

    const email = String(body?.email ?? '').trim().toLowerCase();
    const phone = String(body?.phone ?? '').trim();
    const message = String(body?.message ?? '').trim();
    const budget = String(body?.budget ?? '').trim();
    const lang = body?.lang === 'es' ? 'es' : 'en';

    if (email.length > MAX_LEN.email || !EMAIL_RE.test(email)) {
      return json({ error: 'invalid_email' }, 400);
    }
    if (!message || message.length > MAX_LEN.message) {
      return json({ error: 'invalid_message' }, 400);
    }
    if (phone.length > MAX_LEN.phone || budget.length > MAX_LEN.budget) {
      return json({ error: 'field_too_long' }, 400);
    }

    const text = [
      `From: ${email}`,
      `Phone: ${phone || 'not provided'}`,
      `Budget: ${budget || 'not provided'}`,
      `Language: ${lang}`,
      '',
      message,
    ].join('\n');

    const auth = {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    };

    const send = fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({
        from: FROM,
        to: [TO],
        reply_to: email,
        subject: `Portfolio contact: ${email}`,
        text,
      }),
    });

    // ctx.waitUntil keeps the request alive after the response is returned.
    if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(send);

    let delivered = true;
    try {
      const res = await send;
      if (!res.ok) delivered = false;
    } catch {
      delivered = false;
    }
    if (!delivered) return json({ error: 'upstream_error' }, 502);

    const ack = fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({
        from: FROM,
        to: [email],
        subject:
          lang === 'es'
            ? 'Mensaje recibido — Stuko'
            : 'Message received — Stuko',
        text:
          lang === 'es'
            ? 'Recibi su mensaje. Responda a este correo si desea añadir algo.'
            : 'I received your message. Reply to this email if you need to add anything.',
      }),
    }).catch(() => {});
    if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(ack);
    else await ack;

    return json({ ok: true });
  },
};
