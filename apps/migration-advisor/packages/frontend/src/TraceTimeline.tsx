import { ArrowRight, CircleAlert } from 'lucide-react';

// Start offsets and durations in ms from the checkout trace in previews/traces.webp.
const spans = [
  ['Gateway', 0, 120],
  ['Checkout', 8, 107],
  ['Inventory', 44, 65],
  ['Payment', 72, 30],
  ['PostgreSQL', 73, 25],
] as const;
const duration = spans[0][2];

export function TraceTimeline({ onInspect }: { onInspect: () => void }) {
  return (
    <figure className="trace-timeline" aria-label="Timing of a failed checkout request">
      <div className="trace-axis" aria-hidden="true">
        {[0, 30, 60, 90, 120].map(time => <span key={time} style={{ left: time / duration * 100 + '%' }}>{time} ms</span>)}
      </div>
      <ol>
        {spans.map(([service, start, length]) =>
          <li key={service}>
            <span className="trace-span" style={{ marginLeft: start / duration * 100 + '%', width: length / duration * 100 + '%' }}>
              <span>{service}</span>
              <span className="trace-time">{length} ms</span>
            </span>
          </li>
        )}
      </ol>
      <figcaption>
        <span>Sample trace</span>
        <a href="#tour" onClick={onInspect} aria-label="View logs for the database deadlock">
          <CircleAlert size={16}/>Database deadlock <ArrowRight size={15}/>
        </a>
      </figcaption>
    </figure>
  );
}
