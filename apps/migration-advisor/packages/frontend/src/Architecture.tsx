import { useState } from 'react';
import { AppWindow } from 'lucide-react';
import containerApps from '../../../../../docs/assets/official/02884-icon-service-Worker-Container-App.svg';
import otel from '../../../../../docs/assets/official/opentelemetry-icon-color.svg';
import eventHubs from '../../../../../docs/assets/official/00039-icon-service-Event-Hubs.svg';
import eventstream from '../../../../../docs/assets/official/eventstream_48_item.svg';
import aks from '../../../../../docs/assets/official/10023-icon-service-Kubernetes-Services.svg';
import eventhouse from '../../../../../docs/assets/official/event_house_48_item.svg';
import kql from '../../../../../docs/assets/official/kql_database_64_item.svg';
import dashboard from '../../../../../docs/assets/official/real_time_dashboard_48_item.svg';
import './architecture.css';

// The sample implements the direct route. See docs/{architecture,buffered-architecture,rum}.md.
const paths = [
  {
    name: 'Direct',
    headline: 'Direct ingestion is included.',
    detail: 'The Collector uses a managed identity to write to Eventhouse. Use KQL to drill from minute summaries into individual spans.',
    steps: [
      [containerApps, 'Applications', 'Container Apps or AKS'],
      [otel, 'OpenTelemetry', 'Collector'],
      [eventhouse, 'Fabric Eventhouse', 'Raw telemetry'],
      [kql, 'KQL views', 'Minute summaries'],
      [dashboard, 'Dashboards', 'Fabric or Grafana'],
    ],
  },
  {
    name: 'Buffered',
    headline: 'Buffer bursts with Event Hubs.',
    detail: 'This reference design includes broker templates. Configure the Kafka exporter, Eventstream and table transformations separately.',
    steps: [
      [otel, 'OpenTelemetry', 'Kafka exporter'],
      [eventHubs, 'Azure Event Hubs', 'Buffered batches'],
      [eventstream, 'Fabric Eventstream', 'Ingestion'],
      [eventhouse, 'Fabric Eventhouse', 'Raw batches'],
      [kql, 'KQL tables', 'Parsed signals'],
    ],
  },
  {
    name: 'Browser RUM',
    headline: 'Match page loads to backend calls.',
    detail: 'This optional demo sends synthetic browser timings from Application Insights to Fabric. A shared trace ID links each request to its backend trace.',
    steps: [
      [null, 'Browser', 'Application Insights SDK'],
      [eventHubs, 'Azure Event Hubs', 'Diagnostic export'],
      [aks, 'AKS bridge', 'Workload identity'],
      [eventhouse, 'Fabric Eventhouse', 'Browser events'],
      [dashboard, 'RUM dashboard', 'Fabric'],
    ],
  },
] as const;

export function Architecture() {
  const [selected, setSelected] = useState(0);
  const path = paths[selected];
  return (
    <section id="architecture" className="architecture" aria-labelledby="architecture-title">
      <div className="site-width">
        <div className="architecture-head">
          <h2 className="section-title" id="architecture-title">How it works</h2>
          <div className="architecture-choices" role="radiogroup" aria-label="Telemetry path">
            {paths.map(({ name }, index) => (
              <label key={name}>
                <input type="radio" name="telemetry-path" value={name}
                  checked={index === selected} onChange={() => setSelected(index)} />
                <span>{name}</span>
              </label>
            ))}
          </div>
        </div>
        <figure className="architecture-diagram">
          <ol aria-label={`${path.name} data flow`}>
            {path.steps.map(([icon, label, description]) => (
              <li key={label}>
                <span className="architecture-node" aria-hidden="true">
                  {icon ? <img src={icon} width="38" height="38" alt="" /> : <AppWindow size={36} strokeWidth={1.5} />}
                </span>
                <strong>{label}</strong>
                <span>{description}</span>
              </li>
            ))}
          </ol>
          <figcaption aria-live="polite" aria-atomic="true">
            <strong>{path.headline}</strong> {path.detail}
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
