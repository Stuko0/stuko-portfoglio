import { useState } from 'preact/hooks';

interface FaqItem {
  q: string;
  a: string;
}

interface Props {
  data: FaqItem[];
  ui: { otherQuestions: string; askDirectly: string; contactHref: string; };
}

export default function FaqAccordion({ data, ui }: Props) {
  const [open, setOpen] = useState(0);

  return (
    <>
      <div class="faqs-wrap">
        {data.map((faq, i) => {
          const active = open === i;
          return (
            <div
              key={faq.q}
              class={`faq-item${active ? ' active' : ''}`}
              onClick={() => setOpen(active ? -1 : i)}
            >
              <button type="button" class="faq-head" aria-expanded={active}>
                {faq.q}
                <span class="icon" aria-hidden="true">
                  +
                </span>
              </button>
              <div class="faq-body" aria-hidden={!active}>
                <p>{faq.a}</p>
              </div>
            </div>
          );
        })}
      </div>
      <div class="ask-me">
        <div class="text-body-2 fw-medium text">{ui.otherQuestions}</div>
        <a href={ui.contactHref} class="text-body-2 fw-medium link">
          {ui.askDirectly}
        </a>
      </div>
    </>
  );
}
