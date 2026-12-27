import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { sources } from './sources';
import './public-sources.css';

const topics = [
  'Fabric capacity & storage',
  'Azure services & Grafana',
  'Datadog',
  'Coralogix',
  'Browser telemetry',
  'Alerts & notifications',
] as const;

function topicFor(id: string): typeof topics[number] {
  if (id.startsWith('fabric-') || id === 'azure-retail-fabric') return 'Fabric capacity & storage';
  if (id.startsWith('dd-')) return 'Datadog';
  if (id.startsWith('cx-')) return 'Coralogix';
  if (id.startsWith('appinsights-') || id.startsWith('eventhubs-')) return 'Browser telemetry';
  if (['kql-alerts', 'routing', 'azure-alerts', 'activator'].includes(id)) return 'Alerts & notifications';
  return 'Azure services & Grafana';
}

function References() {
  return (
    <section aria-labelledby="reference-title">
      <h2 id="reference-title">Pricing &amp; documentation</h2>
      <p>Dates show the last review. Links open in a new tab.</p>
      {topics.map(topic => {
        const items = sources.filter(source => topicFor(source.id) === topic);
        return (
          <details key={topic}>
            <summary>
              {topic}
              <span>{items.length} sources</span>
              <ChevronDown size={18} aria-hidden="true"/>
            </summary>
            <ul>
              {items.map(source => (
                <li key={source.id}>
                  <a href={source.url} target="_blank" rel="noreferrer">
                    {source.title} <ArrowUpRight size={15} aria-hidden="true"/>
                  </a>
                  <div>
                    <span>{new URL(source.url).hostname}</span>
                    <time dateTime={source.checked}>{source.checked}</time>
                  </div>
                </li>
              ))}
            </ul>
          </details>
        );
      })}
    </section>
  );
}

export function PublicScope() {
  return (
    <div className="public-sources">
      <section aria-labelledby="boundaries-title">
        <h2 id="boundaries-title">Data and estimates</h2>
        <h3>Your data</h3>
        <p>Calculations and imports run in your browser. Inputs stay in memory unless saved or exported. On shared devices, clear saved plans and delete downloads.</p>
        <p>We collect no browser telemetry. The host may keep access logs.</p>
        <h3>Pricing and capacity</h3>
        <p>Your region determines Fabric capacity and OneLake storage prices. Other Azure services use West US 3 reference rates. Check current offers and contract terms.</p>
        <p>Estimates use two sample Eventhouse workloads. Some charges are excluded. Request a quote for exact costs. Test ingestion and concurrent queries in a pilot.</p>
        <h3>Before deploying</h3>
        <p>The planner has no access to your systems. Keep credentials on the Collector host and existing exporters available for rollback. Test access, schemas, queues and retries.</p>
        <p>The <a href="#tour">product tour</a> uses synthetic data from an independent demo without vendor endorsement. The sample Collector accepts synthetic traffic only.</p>
      </section>
      <References/>
      <section className="font-licenses" aria-labelledby="font-title">
        <h2 id="font-title">Font licenses</h2>
        <p>This site hosts both fonts locally under the SIL Open Font License.</p>
        <p><a href="./licenses/ibm-plex-sans.txt" target="_blank" rel="noreferrer">IBM Plex Sans</a> · Copyright 2019 IBM Corp.</p>
        <p><a href="./licenses/public-sans.txt" target="_blank" rel="noreferrer">Public Sans</a> · Copyright 2015 The Public Sans Project Authors</p>
      </section>
    </div>
  );
}
