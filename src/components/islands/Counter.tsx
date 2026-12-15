import { useEffect, useRef, useState } from 'preact/hooks';

interface Props {
  value: number;
  suffix?: string;
  duration?: number;
}

export default function Counter({ value, suffix = '', duration = 1800 }: Props) {
  // The final value is rendered on the server and survives hydration. Search
  // engines and no-JS visitors read the real figure, never the animation's 0.
  const [animated, setAnimated] = useState(value);
  const [running, setRunning] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !started.current) {
          started.current = true;
          setRunning(true);
          const start = performance.now();
          const animate = (now: number) => {
            const progress = Math.min((now - start) / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            setAnimated(Math.round(value * eased));
            if (progress < 1) requestAnimationFrame(animate);
            else setRunning(false);
          };
          requestAnimationFrame(animate);
        }
      },
      { threshold: 0.4 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [value, duration]);

  return (
    <div class="counter-row" ref={ref}>
      <span class="counter-value counter-final">{value}</span>
      <span class="counter-animated" aria-hidden="true" hidden={!running}>
        {animated}
      </span>
      {suffix && <span class="counter-suffix">{suffix}</span>}
    </div>
  );
}
