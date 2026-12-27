import { useId } from 'react';
import type { ReactNode } from 'react';
import type { NumberKey, Scenario } from './model';
import { fabricPricing } from './fabricPricing';
import { nativeDashboardAssumption, regionalFabricPricing, workbookAlignmentNotice } from './automaticTarget';
import type { calculateAutomatic } from './automaticTarget';

type Props = {
  compact?: boolean;
  scenario:Scenario;
  vendor:'Datadog'|'Coralogix';
  onChange:(patch:Partial<Scenario>)=>void;
  field:(key:NumberKey,hint?:string)=>ReactNode;
};

export function LiveCostPreview({result,vendor,money}:{result:ReturnType<typeof calculateAutomatic>|null;vendor:string;money:(value:number)=>string}) {
  return <output className="live-cost-preview" aria-live="polite" aria-atomic="true">
    {result?<><span>{vendor}{!((vendor==='Datadog'?result.datadog:result.coralogix).complete)&&' known subtotal'}<strong>{money((vendor==='Datadog'?result.datadog:result.coralogix).total)} / month</strong></span>
      <span>Recurring target<strong>{result.target.complete?`${money(result.target.total)} / month`:'Estimate incomplete'}</strong></span>
      <span>Recurring savings<strong>{result.savings===null?'Matching quote / sizing needed':`${money(result.savings)} / month`}</strong></span>
    </>:<span>Estimate paused<strong>Correct blank or invalid inputs</strong></span>}
  </output>;
}

export function CalculatorControls({scenario:s,vendor,onChange,field,compact=false}:Props) {
  const region=regionalFabricPricing(s.region);
  const regionField = <label className="field"><span>Fabric / OneLake region</span>
        <select id="input-region" value={region?.id??s.region} onChange={event=>onChange({region:event.target.value})} aria-describedby="fabric-region-rates">
          {!region&&<option value={s.region}>{s.region} · reselect region / quote required</option>}
          {fabricPricing.regions.map(item=><option key={item.id} value={item.id}>{item.label} ({item.id})</option>)}
        </select>
      </label>;
  const reservation = <label className="check"><input type="checkbox" checked={s.fabricReservation} onChange={event=>onChange({fabricReservation:event.target.checked})}/>Use a one-year Fabric capacity reservation</label>;
  const rateNotes = <>
    <p className="hint">Full annual commitment: CUs × regional annual price ÷ 12 per month, even when paused or in shorter months. Regional hourly coverage is lost if unused; no carryover. Uncheck for PAYG. <a href="https://learn.microsoft.com/en-us/azure/cost-management-billing/reservations/fabric-capacity" target="_blank" rel="noreferrer">Reservation terms</a></p>
    <p className="hint" id="fabric-region-rates">
      {region?<>Fabric PAYG: ${region.paygCUHour}/CU-hour · One-year reservation: {region.reservedCUYear===null?'quote required':`$${region.reservedCUYear}/CU-year`} · OneLake Hot: {region.storageGBMonth===null?'quote required':`$${region.storageGBMonth}/GB-month`}.</>:'Unknown region: reselect a catalog region or obtain a quote. No fallback price is used.'}
      {' '}USD retail rates checked {fabricPricing.checkedAt}. <a href={fabricPricing.source} target="_blank" rel="noreferrer">Azure Retail Prices API</a>. Only Fabric CU and OneLake rates follow the selected region; companion services retain dated West US 3 references.
    </p>
  </>;
  const retentionQuote = <details>
      <summary>Source retention quote</summary>
      {vendor==='Datadog'?<>
        <p className="hint">Known public retention tiers use their matching term rates automatically. For a negotiated or custom-retention quote, enter both its rate and the retention days it covers. Changing days invalidates a mismatched quote.</p>
        <div className="field-grid">{field('ddRetentionQuoteDays','Leave blank to use a known public tier, if available.')}{field('indexRate','Used only when the quoted retention days match the selected source retention.')}</div>
        {s.ddContract.trim()&&<p className="hint">The all-in Datadog actual bill overrides estimated meters. Retention changes do not reprice that actual bill.</p>}
      </>:<>
        <p className="hint">Enter the exact retention period covered by your customer per-priority rates. A published unit illustration is not a quote. No retention multiplier is applied.</p>
        {field('cxQuoteRetentionDays','Confirm matching rates below, then enter their quoted retention days.')}
        <label className="check"><input type="checkbox" checked={!s.cxExample} onChange={event=>onChange({cxExample:!event.target.checked,cxQuoteRetentionDays:''})}/>Rates entered below are a customer quote, not a published illustration</label>
        {s.cxContract.trim()&&<p className="hint">The all-in Coralogix actual bill overrides estimated meters and remains unchanged by retention selection.</p>}
      </>}
    </details>;
  const dashboard = <fieldset className="method-choice"><legend>Dashboard experience</legend>
      {([['grafana','Azure Managed Grafana'],['fabric','Native Fabric RTI dashboards']] as const).map(([dashboard,label])=><label className="check" key={dashboard}><input type="radio" name="dashboard" value={dashboard} checked={s.dashboard===dashboard} onChange={()=>onChange({dashboard})}/>{label}</label>)}
    </fieldset>;
  const dashboardNote = <p className="hint">{s.dashboard==='fabric'?nativeDashboardAssumption:'Grafana includes both X1 hosting (2 Standard Units) and 5 assumed monthly active users at dated West US 3 reference rates.'} <a href="https://learn.microsoft.com/en-us/fabric/enterprise/licenses" target="_blank" rel="noreferrer">Fabric licenses and access</a></p>;
  const historicalLoad = <>
    <label className="check"><input type="checkbox" checked={s.oneTimeLoadEnabled} onChange={event=>onChange({oneTimeLoadEnabled:event.target.checked})}/>Estimate a separate one-time load</label>
    {s.oneTimeLoadEnabled&&<>
      <div className="field-grid">{field('oneTimeLoadGB','Uncompressed historical GB, separate from daily recurring usage. Use 0 for no load.')}{field('oneTimeLoadHours','Dedicated additional PAYG burst window, concurrent with recurring capacity; no reserved spare headroom is assumed.')}</div>
      <p className="hint">Uses the same explicitly illustrative workload ratio and rounded SKU, not a validated ingestion benchmark. One-off compute and finite retained storage are shown separately; neither changes perpetual monthly savings.</p>
    </>}
  </>;

  return <section className="calculator-controls" aria-labelledby="fabric-assumptions-heading">
    <h3 id="fabric-assumptions-heading">Fabric &amp; retention assumptions</h3>
    {compact ? <>
      <div className="field-grid">{regionField}{field('fabricRetentionDays')}</div>
      {dashboard}
      {reservation}
      <p className="hint">{s.fabricReservation
        ? 'Monthly share of the annual cost, including unused hours.'
        : 'Capacity is billed for active hours.'}</p>
      <details>
        <summary>Storage, active hours and {vendor} retention</summary>
        <div className="field-grid">
          {field('fabricHotDays','Part of total retention. Enter 0 to turn off hot cache.')}
          {field('fabricCompressionRatio','Original volume divided by this factor gives stored volume.')}
          {field('hours','Fewer hours can require more capacity to process the same data.')}
          {field(vendor==='Datadog'?'retention':'cxRetentionDays', 'Confirm your contract covers these days.')}
        </div>
        {retentionQuote}
      </details>
      <details><summary>Regional rates and dashboard pricing</summary>
        {rateNotes}
        {dashboardNote}
        <p className="hint">Sizing uses published Eventhouse workload examples. The results have not been validated against the Excel estimator.</p>
      </details>
      <details><summary>One-time historical data load</summary>{historicalLoad}</details>
    </> : <>
      <p className="warning"><strong>{workbookAlignmentNotice}.</strong> Treat these as planning estimates—not a quote—until the checks below match the Excel formulas. The calculator currently uses illustrative published Eventhouse workload references.</p>
    <h4>Verify against the Excel estimator</h4>
    <ul className="workbook-verification">
      <li><strong>Inputs and retention:</strong> The screenshot scenario is 8 GB/day, 7 hot / 30 total retention days, 7:1 compression, 100% active time and US East. The adjustable hot window and compression defaults match the screenshot inputs, not verified workbook formulas.</li>
      <li><strong>Capacity sizing:</strong> The screenshot reports 4 CUs at $0.18/CU-hour; the advisor’s closest case returns F2 (2 CUs). Reconcile the sizing formula, SKU rounding and active-hours basis.</li>
      <li><strong>PAYG breakdown:</strong> Screenshot: $515.62/month ($513.92 capacity + $1.70 OneLake). Compare the advisor’s live estimate only after matching capacity and retained-storage assumptions.</li>
      <li><strong>Reservation:</strong> The screenshot shows $304.22/month, about 41% below its PAYG total. Verify the discount and whether storage is included; <a href="https://learn.microsoft.com/en-us/azure/cost-management-billing/reservations/fabric-capacity" target="_blank" rel="noreferrer">Fabric reservations cover capacity, not storage</a>.</li>
    </ul>
      <div className="field-grid">
        {regionField}
        {field('hours','Active processing hours in this billing month. Fewer hours may require a larger illustrative SKU; zero hours cannot process nonzero recurring data.')}
      {field('fabricRetentionDays','Total target retention, including hot data. Does not change the source bill.')}
      {field('fabricHotDays','Whole days of retained data estimated in hot cache, up to total Fabric retention. Use 0 for no hot cache. Not priced separately.')}
      {field('fabricCompressionRatio','Divides original GB to estimate stored GB. Use 1 for no compression. Applies to recurring data and historical loads, not compute sizing.')}
      {field(vendor==='Datadog'?'retention':'cxRetentionDays',vendor==='Datadog'
        ?'Source indexed-log retention. Public tiers: 3, 7, 15 or 30 days; other days need a matching customer quote.'
        :'Source retention is quote-dependent, not proportional to days. Confirm that your quoted rates cover this retention.')}
      </div>
      {reservation}
      {rateNotes}
      {retentionQuote}
      {dashboard}
      {dashboardNote}
      <h3>One-time historical data load</h3>
      {historicalLoad}
    </>}
    {region&&s.fabricReservation&&region.reservedCUYear===null&&<p className="warning">No published one-year reservation offer for this region. Obtain a matching quote or explicitly uncheck the reservation to use PAYG.</p>}
    {region&&region.storageGBMonth===null&&<p className="warning">OneLake storage has no published rate in this regional snapshot. A matching quote is required; no other region is substituted.</p>}
  </section>;
}

export function StorageFootprint({automatic}:{automatic:ReturnType<typeof calculateAutomatic>['automatic']}) {
  const {retainedGB, retentionDays, hotGB, hotDays, compressionRatio}=automatic;
  return <p className="hint">
    Recurring storage at steady state ({compressionRatio}× compression):
    {' '}<strong>{retainedGB.toLocaleString()} GB total retained</strong> ({retentionDays} days),
    including <strong>{hotGB.toLocaleString()} GB hot cache</strong> ({hotDays} days).
    Only total retained storage is priced; no separate cache charge is estimated.
  </p>;
}

export function OneTimeLoadSummary({result,money}:{result:ReturnType<typeof calculateAutomatic>;money:(value:number)=>string}) {
  const headingId=useId();
  const load=result.oneTime;
  if(!load.enabled) return null;
  const cost=(value:number|null)=>value===null?'Estimate incomplete':money(value);
  return <section className="one-time-summary" aria-labelledby={headingId}>
    <h3 id={headingId}>One-time load · separate setup estimate</h3>
    {!load.complete&&<p className="warning">Estimate incomplete. Regional pricing or measured peak sizing is required. Recurring monthly totals and savings above exclude this load.</p>}
    <dl className="totals-summary">
      <div><dt>One-off PAYG compute · {load.capacityUnits===null?'outside range':load.capacityUnits===0?'no burst capacity':`F${load.capacityUnits} × ${load.hours} hours`}</dt><dd>{cost(load.computeCost)}</dd></div>
      <div><dt>Loaded storage · {load.retainedGB.toLocaleString()} GB · monthly run-rate while retained</dt><dd>{cost(load.storageMonthlyWhileRetained)} / month</dd></div>
      <div><dt>First-month loaded storage · day-one import assumption</dt><dd>{cost(load.firstMonthStorage)}</dd></div>
      <div><dt>First-month setup addition · compute + prorated loaded storage</dt><dd>{cost(load.total)}</dd></div>
      <div><dt>First-month target total · recurring + setup addition</dt><dd>{cost(result.firstMonthTotal)}</dd></div>
    </dl>
    <details><summary>Load assumptions &amp; exclusions</summary><ul>{load.assumptions.map(item=><li key={item}>{item}</li>)}</ul></details>
  </section>;
}

export function CalculatorAssumptions({result,money}:{result:ReturnType<typeof calculateAutomatic>;money:(value:number)=>string}) {
  const {automatic}=result;
  return <details className="automatic-details"><summary>Automatic target assumptions &amp; limitations</summary>
    <p>{automatic.lowerMonthly===null||automatic.upperMonthly===null?'Estimate incomplete: resolve regional pricing, the processing window or pilot sizing.':`Sensitivity references: ${money(automatic.lowerMonthly)}–${money(automatic.upperMonthly)} / month. The lower-activity and continuous-query examples are illustrative, not confidence bounds or a complete bill.`}</p>
    {automatic.lowerMonthly!==null&&automatic.lowerMonthly===automatic.upperMonthly&&<p>Both references use the same minimum always-on capacity baseline. Equal amounts do not eliminate sizing uncertainty.</p>}
    <p className="warning">This is not a validated GB-to-Fabric sizing formula. Actual cost may fall outside this range. No guaranteed savings or equivalent-coverage promise; benchmark ingestion, queries and concurrency before sizing.</p>
    <p>{automatic.basis}</p>
    <h3>Read-only planning assumptions</h3><ul>{automatic.assumptions.map(item=><li key={item}>{item}</li>)}</ul>
    <h3>Limitations &amp; excluded costs</h3><ul>{automatic.limitations.map(item=><li key={item}>{item}</li>)}</ul>
  </details>;
}

export function CalculatorPrintAssumptions({result,scenario,labels,money}:{result:ReturnType<typeof calculateAutomatic>|null;scenario:Scenario;labels:Record<NumberKey,string>;money:(value:number)=>string}) {
  if(!result) return <p>Estimate paused: blank or invalid calculator inputs. No costs or savings calculated.</p>;
  const {automatic}=result;
  return <>
    <h2>Calculator assumptions</h2>
    <p>Region: {automatic.region} ({automatic.regionId}). Fabric pricing checked {automatic.pricing.checkedAt}: PAYG {automatic.pricing.paygCUHour===null?'quote required':`$${automatic.pricing.paygCUHour}/CU-hour`}; reservation {automatic.pricing.reservedCUYear===null?'quote required':`$${automatic.pricing.reservedCUYear}/CU-year`}; OneLake {automatic.pricing.storageGBMonth===null?'quote required':`$${automatic.pricing.storageGBMonth}/GB-month`}. {automatic.pricing.source}</p>
    <p>Fabric reservation: {scenario.fabricReservation?'one year, full annual commitment amortized over 12 months; unused hourly coverage lost':'PAYG'}. Dashboard: {scenario.dashboard==='fabric'?'native Fabric RTI Real-Time/KQL Dashboards':'Azure Managed Grafana'}. One-time load: {scenario.oneTimeLoadEnabled?'enabled, separately priced':'not included'}.</p>
    <dl>{(['hours','fabricRetentionDays','fabricHotDays','fabricCompressionRatio','retention','ddRetentionQuoteDays','cxRetentionDays','cxQuoteRetentionDays','oneTimeLoadGB','oneTimeLoadHours'] as NumberKey[]).map(key=><div key={key}><dt>{labels[key]}</dt><dd>{scenario[key]||'Not quoted'}</dd></div>)}</dl>
    <StorageFootprint automatic={automatic}/>
    <OneTimeLoadSummary result={result} money={money}/>
  </>;
}
