import { useId, useState, type PointerEvent } from 'react';
import { CircleHelp } from 'lucide-react';
import { hours, number, signed, time, forecast, type Forecast, type Shop, type Offer } from './forecast';

function curve(series: number[], maximum: number) {
  const stride = 600 / (series.length - 1);
  const y = series.map((v) => 200 - (v / maximum) * 200);
  const slope = y.map((v, i) => {
    const a = v - (y[i - 1] ?? v),
      b = (y[i + 1] ?? v) - v;
    return a * b > 0 ? (2 * a * b) / (a + b) : 0;
  });
  let d = 'M0 ' + y[0];
  for (let i = 1; i < y.length; i++) {
    const x = i * stride;
    d +=
      ' C' +
      [x - (stride * 2) / 3, y[i - 1] + slope[i - 1] / 3, x - stride / 3, y[i] - slope[i] / 3, x, y[i]].join(' ');
  }
  return d;
}

export function Spark({ series }: { series: number[] }) {
  const id = useId();
  const path = curve(series, Math.max(...series, 1) * 1.1);
  return (
    <svg className="spark" viewBox="0 0 600 210" preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id={id} x2="0%" y2="100%">
          <stop stopColor="currentColor" stopOpacity=".23" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".01" />
        </linearGradient>
      </defs>
      <path d={path + ' V210 H0 Z'} fill={'url(#' + id + ')'} />
      <path d={path} stroke="currentColor" fill="none" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function stepSize(peak: number) {
  const tens = 10 ** Math.floor(Math.log10(Math.max(peak / 4, 1)));
  return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((v) => Math.ceil(v * tens)).find((v) => v * 4 >= peak) ?? peak;
}

export function Chart({
  model,
  onHelp,
  shop,
  active,
}: {
  model: Forecast;
  onHelp: () => void;
  shop: Shop;
  active: Offer[];
}) {
  const [comparison, setComparison] = useState('');
  const selected = active.length > 1 && active.find((offer) => offer.id === comparison);
  const without =
    selected &&
    forecast(
      shop,
      active.filter((offer) => offer.id !== comparison),
    );
  const [cash, setCash] = useState(true);
  const [cursor, setCursor] = useState<number | null>(null);
  const id = useId();
  const series = cash ? model.revenue : model.visits;
  const before = without ? (cash ? without.revenue : without.visits) : cash ? model.unaffected : model.base;
  const diff = without
    ? cash
      ? model.turnover - without.turnover
      : model.total - without.total
    : cash
      ? model.deltaRevenue
      : model.deltaVisits;
  const baseline = selected ? '不含此券' : '未发放';
  const peak = Math.max(...series);
  const index = cursor ?? series.indexOf(peak);
  const step = stepSize(Math.max(...before, peak) * 1.04);
  const max = step * 4;
  const area = curve(series, max);
  const format = (value: number) => (cash ? '¥' : '') + number(value) + (cash ? '' : ' 人');
  const pct = (index / (series.length - 1)) * 100;
  const position = { left: pct + '%' };
  const label = cash ? '营收' : '进店客流';
  function locate(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const nearest = Math.round(((event.clientX - rect.left) / rect.width) * (hours.length - 1));
    setCursor(Math.max(0, Math.min(hours.length - 1, nearest)));
  }
  return (
    <section className="panel chart">
      <div className="row-between">
        <h2>
          福利效果推演
          <button className="icon-button explain" title="查看推演口径" aria-label="查看推演口径" onClick={onHelp}>
            <CircleHelp size={16} />
          </button>
        </h2>
        <div className="switch">
          {['营收', '客流'].map((item, i) => (
            <button key={item} aria-pressed={cash === !i} onClick={() => setCash(!i)}>
              {item}
            </button>
          ))}
        </div>
      </div>
      {active.length > 1 && (
        <label className="comparison">
          对比活动
          <select value={selected ? selected.id : ''} onChange={(event) => setComparison(event.target.value)}>
            <option value="">全部上架活动</option>
            {active.map((offer, index) => (
              <option key={offer.id} value={offer.id}>
                {index + 1}. {offer.title} · {offer.limit} 份
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="chart-meta">
        <span className="legend">
          <i />
          发放后
          <i />
          {baseline}
        </span>
        <span>
          {active.length ? (
            <>
              全天{label}{' '}
              <b className={diff < 0 ? 'bad' : 'good'}>
                {signed(diff)} {cash ? '元' : '人'}
              </b>
            </>
          ) : (
            '未投放福利，两条曲线重合'
          )}
        </span>
      </div>
      <div className="plot">
        <div className="axes" aria-hidden>
          {[0, 1, 2, 3, 4].map((n) => (
            <div className="tick" key={n} style={{ bottom: n * 25 + '%' }}>
              <span>{number(step * n)}</span>
            </div>
          ))}
          {hours.map(
            (hour, i) =>
              i % 2 === 0 && (
                <span className="hour" key={hour} style={{ left: (i / (hours.length - 1)) * 100 + '%' }}>
                  {time(hour)}
                </span>
              ),
          )}
        </div>
        <svg className="plot-lines" viewBox="0 0 600 200" preserveAspectRatio="none" aria-hidden>
          <defs>
            <linearGradient id={id} x2="0%" y2="100%">
              <stop stopColor="#ff6629" stopOpacity=".24" />
              <stop offset="1" stopColor="#ff9e45" stopOpacity=".012" />
            </linearGradient>
          </defs>
          <path d={area + ' V200 H0 Z'} fill={'url(#' + id + ')'} />
          <path
            d={curve(before, max)}
            stroke="#9a9b99"
            strokeWidth="2"
            strokeDasharray="4 5"
            vectorEffect="non-scaling-stroke"
            fill="none"
          />
          <path
            d={area}
            stroke="#ef5324"
            strokeWidth="2.75"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            fill="none"
          />
        </svg>
        <div className="guide" style={position} />
        <div className="mark" style={{ ...position, bottom: (series[index] / max) * 100 + '%' }} />
        {cursor === null ? (
          <div
            className="peak"
            style={{
              left: 'min(calc(100% - 26px), max(24px, ' + pct + '%))',
              bottom: (series[index] / max) * 100 + '%',
            }}
          >
            {format(series[index])}
          </div>
        ) : (
          <div
            className="chart-tip"
            style={pct < 50 ? { left: 'calc(' + pct + '% + 10px)' } : { right: 'calc(' + (100 - pct) + '% + 10px)' }}
          >
            <strong>{time(hours[index])}</strong>
            <span>
              发放后 <b>{format(series[index])}</b>
            </span>
            <span>
              {baseline} <b>{format(before[index])}</b>
            </span>
            {index > 0 && (
              <span>
                较上小时{' '}
                <b>
                  {signed(series[index] - series[index - 1])}
                  {cash ? ' 元' : ' 人'}
                </b>
              </span>
            )}
          </div>
        )}
        <div
          className="plot-input"
          tabIndex={0}
          role="slider"
          aria-valuemin={hours[0]}
          aria-valuemax={hours[hours.length - 1]}
          aria-valuenow={hours[index]}
          aria-label={label + '逐时对比'}
          aria-valuetext={
            time(hours[index]) + ' 发放后 ' + format(series[index]) + ' ' + baseline + ' ' + format(before[index])
          }
          onPointerMove={locate}
          onPointerDown={locate}
          onPointerLeave={(event) => {
            if (event.pointerType === 'mouse') setCursor(null);
          }}
          onBlur={() => setCursor(null)}
          onKeyDown={(event) => {
            if (event.key === 'ArrowLeft') setCursor(Math.max(0, index - 1));
            if (event.key === 'ArrowRight') setCursor(Math.min(hours.length - 1, index + 1));
            if (event.key === 'Escape') setCursor(null);
          }}
        />
      </div>
    </section>
  );
}
