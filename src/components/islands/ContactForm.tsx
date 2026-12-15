import { useState } from 'preact/hooks';

interface ContactStrings {
  emailLabel: string;
  emailPlaceholder: string;
  phoneLabel: string;
  phonePlaceholder: string;
  messageLabel: string;
  messagePlaceholder: string;
  submit: string;
  sending: string;
  success: string;
  error: string;
  budgetLabel: string;
  budgetOptions: string[];
  direct: string;
}

interface Props {
  data: ContactStrings;
  lang: 'en' | 'es';
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function ContactForm({ data, lang }: Props) {
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [budget, setBudget] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'ok' | 'err'>('idle');

  const submit = async (e: Event) => {
    e.preventDefault();
    if (status === 'loading') return;
    if (!EMAIL_RE.test(email.trim()) || !message.trim()) {
      setStatus('err');
      return;
    }
    setStatus('loading');
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          phone: phone.trim(),
          message: message.trim(),
          budget,
          lang,
          website: honeypot,
        }),
      });
      if (!res.ok) throw new Error('contact_failed');
      setStatus('ok');
      setEmail('');
      setPhone('');
      setMessage('');
      setBudget('');
    } catch {
      setStatus('err');
    }
  };

  const feedback =
    status === 'ok' ? data.success : status === 'err' ? data.error : '';

  return (
    <>
      <form class="form-contact" onSubmit={submit} novalidate>
        <fieldset class="fiel-mail">
          <label class="text-xs" for="mail">{data.emailLabel}</label>
          <input
            type="email"
            name="mail"
            id="mail"
            placeholder={data.emailPlaceholder}
            required
            autocomplete="email"
            value={email}
            onInput={(e) => setEmail((e.currentTarget as HTMLInputElement).value)}
          />
        </fieldset>
        <fieldset class="fiel-phone">
          <label class="text-xs" for="phone">{data.phoneLabel}</label>
          <input
            type="tel"
            name="phone"
            id="phone"
            placeholder={data.phonePlaceholder}
            autocomplete="tel"
            value={phone}
            onInput={(e) => setPhone((e.currentTarget as HTMLInputElement).value)}
          />
        </fieldset>
        <fieldset class="fiel-text">
          <label class="text-xs" for="message">{data.messageLabel}</label>
          <textarea
            id="message"
            name="message"
            placeholder={data.messagePlaceholder}
            required
            value={message}
            onInput={(e) => setMessage((e.currentTarget as HTMLTextAreaElement).value)}
          />
        </fieldset>
        <fieldset class="fiel-budget">
          <label class="text-xs" for="budget">{data.budgetLabel}</label>
          <select
            id="budget"
            name="budget"
            value={budget}
            onChange={(e) => setBudget((e.currentTarget as HTMLSelectElement).value)}
          >
            <option value="">{data.budgetOptions[0]}</option>
            {data.budgetOptions.slice(1).map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
        </fieldset>
        <input
          class="visually-hidden"
          type="text"
          name="website"
          tabindex={-1}
          autocomplete="off"
          aria-hidden="true"
          value={honeypot}
          onInput={(e) => setHoneypot((e.currentTarget as HTMLInputElement).value)}
        />
        <div class="bot-btn send-wrap">
          <button type="submit" class="text-body-2 fw-medium btn-royal" disabled={status === 'loading'}>
            <span class="flex-grow-1 text-start">
              {status === 'loading' ? data.sending : data.submit}
            </span>
            <span aria-hidden="true">↗</span>
          </button>
        </div>
      </form>
      <p class={`form-contact-msg ${status}`} role="status" aria-live="polite">{feedback}</p>
      <a class="form-contact-direct" href="mailto:contact@stuko.dev">{data.direct}</a>
    </>
  );
}
