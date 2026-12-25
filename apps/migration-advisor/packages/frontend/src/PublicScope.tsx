export function PublicScope() {
  return <>
    <h2>Public planning boundaries</h2>
    <p>This standalone app provides the cost calculator and OTel configuration helper without deploying the full solution or signing in to Fabric. It does not connect to vendors, discover Fabric items, migrate dashboards or alerts, or apply configuration. There is no credential entry or source-system write operation.</p>
    <p>Inputs and local file imports stay in memory unless you choose browser save or export. Browser storage is optional; clear saved plans on shared devices. No browser telemetry is collected. Your hosting service may keep normal access logs.</p>
    <p>Estimates reuse the advisor’s dated price references and illustrative sizing assumptions. Validate regional rates, contract coverage, capacity and retention with your own quotes and pilot. The calculator does not establish feature parity, production readiness or a complete bill.</p>
    <p>Generated OTel artifacts are local suggestions, not applied changes. Merge additive fragments carefully, preserve existing exporters for rollback, and validate schemas, queues, retries and access on the Collector host. Credentials are environment references only. Deploy and secure your own Collector and Fabric destination separately.</p>
    <h3>Licenses</h3>
    <p>IBM Plex Sans is self-hosted under the <a href="./licenses/ibm-plex-sans.txt" target="_blank" rel="noreferrer">complete SIL Open Font License and copyright notice</a>.</p>
  </>;
}
