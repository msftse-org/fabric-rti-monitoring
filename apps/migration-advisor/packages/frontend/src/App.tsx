import { DatadogMigration } from './DatadogMigration';
import { PlannerApp } from './PlannerApp';

// Only the protected Fabric app imports the authenticated migration workflow.
export function App({ telemetryConfigured = false }: { telemetryConfigured?: boolean } = {}) {
  return <PlannerApp telemetryConfigured={telemetryConfigured} migrationWorkflow={<DatadogMigration/>}/>;
}
