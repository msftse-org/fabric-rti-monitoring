import { useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowRight, ArrowUpRight, ChartGantt, ChartLine, Expand, Logs, Menu, Moon, Printer, Sun, X } from 'lucide-react';
import type { FlowRoute } from './flow';
import { Architecture } from './Architecture';
import { TraceTimeline } from './TraceTimeline';
import mark from '../public-app/mark.svg';
import overview from './previews/overview.webp';
import traces from './previews/traces.webp';
import logs from './previews/logs.webp';

const repository = 'https://github.com/msftse-org/fabric-rti-monitoring';
const hostedTools = 'https://frti-planning-tools-qfyxvxwkn52co.azurewebsites.net/';
const guides = repository + '/blob/main/docs/';
const links = [
  ['tour', 'Demo', '#tour'],
  ['architecture', 'Architecture', '#architecture'],
  ['cost', 'Cost calculator', '#cost/input'],
  ['otel', 'OTel setup', '#otel/input'],
  ['sources', 'Sources', '#sources'],
] as const;
const signals = ['Metrics', 'Traces', 'Logs'] as const;
type Signal = typeof signals[number];
const investigation = {
  Metrics: {
    icon: ChartLine,
    image: overview,
    title: '11.96% of checkouts failed',
    detail: 'Of 2,224 checkout requests, 11.96% failed. Open a trace from the spike in errors.',
    alt: 'Checkout service summary with request and error charts and 632 ms p95 latency.',
  },
  Traces: {
    icon: ChartGantt,
    image: traces,
    title: '120 ms checkout trace',
    detail: 'One failed checkout took 120 ms. The payment service spent 25 ms waiting on PostgreSQL.',
    alt: 'A trace waterfall showing the failed payment operation and its PostgreSQL span.',
  },
  Logs: {
    icon: Logs,
    image: logs,
    title: 'PostgreSQL deadlock',
    detail: 'Logs for the same trace ID show a deadlock while the payment service wrote to PostgreSQL.',
    alt: 'Correlated log records for the selected request, including a payment deadlock error.',
  },
};

function Brand({ id }: { id?: string }) {
  return <a id={id} className="site-brand" href="#overview"><img src={mark} width="36" height="36" alt=""/>RTI Monitor</a>;
}

function SiteNav({ view, dark, toggleTheme }: { view: FlowRoute['view']; dark: boolean; toggleTheme: () => void }) {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  return (
    <header className="site-header" onKeyDown={event => {
      if (event.key === 'Escape' && open) { setOpen(false); menu.current?.focus(); }
    }} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
      onClick={event => {
        const link = (event.target as Element).closest('a');
        if (!link) return;
        setOpen(false);
        if (link.hash === window.location.hash && !document.getElementById(link.hash.slice(1))) {
          window.scrollTo(0, 0);
          document.querySelector<HTMLElement>('#main h1')?.focus({ preventScroll: true });
        }
      }}>
      <div className="site-width site-bar">
        <Brand id="nav-overview"/>
        <button className="site-icon site-menu" ref={menu} onClick={() => setOpen(!open)}
          aria-controls="public-nav" aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open}>
          {open ? <X/> : <Menu/>}
        </button>
        <nav id="public-nav" className={open ? 'is-open' : ''} aria-label="Main navigation">
          {links.map(([id, name, href]) => <a key={id} href={href} id={`nav-${id}`} aria-current={view === id ? 'page' : undefined}>{name}</a>)}
        </nav>
        <div className="site-actions">
          <button className="site-icon" onClick={toggleTheme} aria-label={`Switch to ${dark ? 'light' : 'dark'} theme`}>
            {dark ? <Sun size={19}/> : <Moon size={19}/>}
          </button>
          <a className="site-button" href="#get-started">Get started</a>
        </div>
      </div>
    </header>
  );
}

function ProductTour({ selected, onSelect }: { selected: Signal; onSelect: (signal: Signal) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const step = investigation[selected];
  function enlarge() {
    dialog.current?.showModal();
    const frame = viewport.current;
    if (!frame) return;
    // On phones, start at the error detail, trace waterfall or error-rate plot.
    const focalPoint = { Logs: .84, Traces: .67, Metrics: .66 }[selected];
    frame.scrollLeft = frame.scrollWidth * focalPoint - frame.clientWidth / 2;
  }
  return (
    <section className="tour" id="tour" aria-labelledby="tour-title">
      <div className="site-width tour-layout">
        <div className="tour-content">
          <h2 id="tour-title" className="section-title">Why did checkout fail?</h2>
          <div className="tour-steps" role="group" aria-label="Investigation views">
            {signals.map(name => {
              const Icon = investigation[name].icon;
              return (
                <button type="button" key={name} aria-pressed={name === selected} aria-controls="tour-preview tour-detail" onClick={() => onSelect(name)}>
                  <Icon size={16} aria-hidden="true"/>{name}
                </button>
              );
            })}
          </div>
          <p id="tour-detail" aria-live="polite" aria-atomic="true">{step.detail}</p>
          <a href={guides+'mock-apps.md'} target="_blank" rel="noreferrer">Demo app with synthetic data <ArrowUpRight size={15}/></a>
        </div>
        <button type="button" id="tour-preview" className="preview-open" aria-label={`Enlarge ${selected} screenshot`} onClick={enlarge}>
          <img src={step.image} width="2600" height="1464" alt={step.alt}/>
          <Expand size={18}/>
        </button>
      </div>
      <dialog ref={dialog} aria-labelledby="preview-title" className="site-dialog">
        <header><strong id="preview-title">{step.title}</strong>
          <button className="site-icon" aria-label="Close screenshot" onClick={() => dialog.current?.close()}><X size={21}/></button>
        </header>
        <div ref={viewport} tabIndex={0}><img src={step.image} alt={step.alt}/></div>
      </dialog>
    </section>
  );
}

function BriefHeader({ page }: { page: number }) {
  return <div className="brief-header">
    <div className="site-brand"><img src={mark} width="30" height="30" alt=""/>RTI Monitor</div>
    <span>Solution brief &nbsp; / &nbsp; {page}</span>
  </div>;
}

// A printed copy can be opened away from the original host.
function ToolLink({ route, children }: { route: 'cost' | 'otel'; children: ReactNode }) {
  const hash = `#${route}/input`;
  return <>
    <a className="local-tool" href={hash}>{children}</a>
    <a className="printed-tool" href={hostedTools + hash}>{children}</a>
  </>;
}

function Overview() {
  const [selected, setSelected] = useState<Signal>('Metrics');
  return (
    <main id="main" className="site-home" tabIndex={-1}>
      <BriefHeader page={1}/>
      <section className="site-width site-hero" id="overview" aria-labelledby="site-title">
        <div className="hero-copy">
          <h1 id="site-title">Observability on<br/>Microsoft Fabric</h1>
          <p>Investigate failed requests with OpenTelemetry logs, metrics and traces in your own Fabric workspace.</p>
          <div className="hero-actions">
            <a className="site-button" href="#tour">Explore the demo <ArrowRight size={17}/></a>
            <a className="site-link" href="#cost/input">Estimate costs</a>
          </div>
        </div>
        <TraceTimeline onInspect={() => setSelected('Logs')}/>
      </section>
      <ProductTour selected={selected} onSelect={setSelected}/>
      <div className="site-width brief-evidence">
        <strong>Payment service log</strong>
        <code>payments.insert_transaction failed: deadlock detected</code>
      </div>
      <BriefHeader page={2}/>
      <Architecture/>
      <section className="site-width adoption" id="get-started" aria-labelledby="adoption-title">
        <div>
          <h2 className="section-title" id="adoption-title">Run a pilot</h2>
          <p>You’ll need an Azure subscription, Fabric capacity or a trial, and permission to grant database access. Azure charges apply.</p>
          <div className="pilot-links">
            <a className="site-button" href={repository} target="_blank" rel="noreferrer">View on GitHub <ArrowUpRight size={17}/></a>
            <button className="site-link" type="button" onClick={() => window.print()}><Printer size={16}/>Print solution brief</button>
          </div>
        </div>
        <ol>
          <li><h3>Size your workload</h3>
            <p>Enter daily volumes and retention in the <ToolLink route="cost">cost calculator</ToolLink>. Your data stays in your browser.</p></li>
          <li><h3>Deploy the sample</h3>
            <p>Set up the Collector and Eventhouse with the <a href={guides+'deployment.md'}>Bicep guide</a> or <a href={guides+'terraform-deployment.md'}>Terraform guide</a>. Use synthetic data only.</p></li>
          <li><h3>Verify your first request</h3>
            <p>Match a trace to its logs in the <a href={guides+'demo-guide.md'}>60-request demo</a>. Read the <a href={guides+'security-and-operations.md'}>security guide</a> before adapting the <ToolLink route="otel">Collector configuration</ToolLink>.</p></li>
        </ol>
      </section>
      <div className="brief-resources site-width">
        <strong>Check the results</strong>
        <p>For one successful demo run in an empty database, look for 60 requests, 240 spans, 60 logs and 120 metric points. The demo simulates 12 failed requests.</p>
        <a href={guides+'validation.md'}>Validation guide <ArrowUpRight size={14}/></a>
      </div>
    </main>
  );
}

export type PublicSiteProps = {
  route: FlowRoute;
  dark: boolean;
  toggleTheme: () => void;
  children: ReactNode;
};

export function PublicSite({ route: { view, step }, dark, toggleTheme, children }: PublicSiteProps) {
  const tool = view === 'cost' || view === 'otel' || view === 'sources';
  useLayoutEffect(() => {
    const target = document.getElementById(tool ? 'main' : view);
    const heading = target?.querySelector<HTMLElement>('h1, h2');
    document.title = tool ? `${heading?.textContent} - RTI Monitor` : 'RTI Monitor - Observability on Microsoft Fabric';
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
    if (view === 'cost' && step === 'results') document.getElementById('cost-live-results')?.scrollIntoView({ block: 'start' });
    else if (tool || view === 'overview') window.scrollTo(0, 0);
    else target?.scrollIntoView({ block: 'start' });
  }, [tool, view, step]);
  return (
    <>
      <a className="skip" href="#main" onClick={event => { event.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to content</a>
      <SiteNav view={view} dark={dark} toggleTheme={toggleTheme}/>
      {tool ? <div className="public-planner">{children}</div> : <Overview/>}
      <footer className="site-footer">
        <div className="site-width"><Brand/><span>Open-source sample for Microsoft Fabric</span>
          <a href="#sources">Sources &amp; privacy</a><a href={repository}>GitHub <ArrowUpRight size={15}/></a>
        </div>
      </footer>
    </>
  );
}
