import { ArrowDown } from 'lucide-react';
import { BreakdownBar } from './SavingsSummary';
import type { calculateAutomatic } from './automaticTarget';
import type { Vendor } from './catalog';

type EstimateProps = {
  result: ReturnType<typeof calculateAutomatic> | null;
  vendor: Vendor;
  money: (value: number) => string;
  onReview: () => void;
};

export function EstimateSummary({ result, vendor, money, onReview }: EstimateProps) {
  if (!result) return <aside className="estimate-panel" role="status">
    <h2>Estimate paused</h2>
    <p>Correct the highlighted fields to resume.</p>
  </aside>;

  const { automatic, target, savings } = result;
  const source = vendor === 'Datadog' ? result.datadog : result.coralogix;

  return (
    <aside className="estimate-panel" aria-label="Estimated monthly costs">
      <div className="estimate-total">
        <h2>Azure + Fabric</h2>
        <output aria-live="polite" aria-atomic="true" aria-label="Estimated monthly Azure and Fabric cost">
          {target.complete ? <><strong>{money(target.total)}</strong> / month</> : 'Estimate incomplete'}
        </output>
        <p>{automatic.dailyGB.toLocaleString()} GB/day · {automatic.region} · {automatic.capacitySKU}</p>
      </div>
      {target.complete ?
        <BreakdownBar lines={target.lines} label="Estimated Azure and Fabric charges" fabric money={money}/> :
        <p className="warning">Check regional prices, active hours and capacity requirements in the cost breakdown.</p>}
      <div className="estimate-compare">
        <div><span>{vendor} estimate</span><strong>{source.complete ? money(source.total) : 'Quote needed'}</strong></div>
        {savings !== null && <div><span>Monthly difference</span>
          <strong>{money(Math.abs(savings))} {savings > 0 ? 'less' : savings < 0 ? 'more' : ''}</strong>
        </div>}
        {result.oneTime.enabled && <div><span>First month with import</span>
          <strong>{result.firstMonthTotal === null ? 'Incomplete' : money(result.firstMonthTotal)}</strong>
        </div>}
      </div>
      <p className="estimate-note">USD estimate for continuous queries{automatic.reservation ? ' with a one-year reservation' : ' at pay-as-you-go rates'}. Verify capacity in a pilot.</p>
      <button type="button" className="site-link" onClick={onReview}>View cost breakdown <ArrowDown size={16}/></button>
    </aside>
  );
}
