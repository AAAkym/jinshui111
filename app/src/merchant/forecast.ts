import type { shops } from '../market/catalog';
import type { useMarket } from '../market/client';

export type Shop = (typeof shops)[number];
export type Market = ReturnType<typeof useMarket>;
export type Offer = Market['offers'][number];
export type Draft = Parameters<Market['publish']>[0];

export const hours = Array.from({ length: 13 }, (_, i) => i + 10);
export const number = (n: number) => n.toLocaleString('zh-CN', { maximumFractionDigits: 1 });
export const signed = (n: number) => (n > 0 ? '+' : '') + number(n);
export const time = (hour: number) => hour + ':00';
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const bell = (hour: number, peak: number, width: number) => Math.exp(-0.5 * ((hour - peak) / width) ** 2);

// Counterfactual 13-hour comparison only. Browser claims and redemptions are
// displayed from the shared ledger separately and never fabricated into sales.
export function forecast(shop: Shop, campaigns: Draft[]) {
  const { price, capacity, wait } = shop;
  const seed = Array.from(shop.name).reduce((s, c) => s + c.charCodeAt(0), 0);
  const meals = /餐|火锅|烧烤|小吃|食/.test(shop.category);
  const profile = hours.map(
    (hour) =>
      (0.23 +
        bell(hour, 12.5, 1) * (meals ? 0.72 : 0.35) +
        bell(hour, 15.4, 1.45) * (meals ? 0.15 : 0.48) +
        bell(hour, 18.7 + (seed % 3) * 0.35, 1.38) * 0.82) *
      (1 + 0.045 * Math.cos(seed + hour * 1.3)),
  );
  const peak = wait > 0 ? 1 + wait / 60 : 0.72 + (seed % 13) / 100;
  const demand = profile.map((weight) => (weight / Math.max(...profile)) * peak * capacity);
  const base = demand.map((count) => Math.min(capacity, Math.round(count)));

  // Larger thresholds reduce eligibility. Model a single, non-stackable
  // benefit per order, with the total reach bounded by the shop's capacity.
  let uses = 0,
    discountCost = 0;
  for (const offer of campaigns) {
    const basket = Math.max(offer.threshold, price, 1);
    const saving = offer.kind === 'minus' ? offer.amount : basket * (1 - offer.amount / 10);
    const depth = Math.min(1, saving / basket);
    const eligible = (price / basket) ** 2;
    const interest = sum(base) * eligible * 0.26 * Math.sqrt(depth / 0.15);
    const use = Math.min(offer.limit, interest);
    uses += use;
    discountCost += use * depth * price;
  }
  const coverage = Math.min(0.67, uses / Math.max(1, sum(base)));
  const averageDiscount = discountCost / Math.max(uses, 0.001);
  const unaffected = base.map((n) => n * price);
  const arrivals = demand.map((count, i) => count + base[i] * coverage * 0.52);
  // Allocate incremental visitors across the day before rounding. A single
  // coupon may otherwise produce several extra visits in different hours.
  let requested = 0;
  const visits = base.map((count) => {
    const previous = Math.round(requested);
    requested += count * coverage * 0.52;
    return Math.min(capacity, count + Math.round(requested) - previous);
  });
  // Round cumulative estimates to avoid losing a whole small campaign by
  // rounding every hour down. Never exceed the published number of coupons.
  let running = 0;
  const revenue = visits.map((n, i) => {
    const before = Math.round(running);
    running += base[i] * coverage;
    return Math.max(0, Math.round(n * price - (Math.round(running) - before) * averageDiscount));
  });
  const queue = arrivals.map((count) => Math.max(0, Math.round((count / capacity - 1) * 60)));
  const spare = visits.map((count) => capacity - count);
  const quietIndex = spare.slice(3, 8).indexOf(Math.max(...spare.slice(3, 8))) + 3;
  return {
    revenue,
    unaffected,
    visits,
    base,
    queue,
    turnover: sum(revenue),
    deltaRevenue: sum(revenue) - sum(unaffected),
    total: sum(visits),
    deltaVisits: sum(visits) - sum(base),
    peakWait: Math.max(...queue),
    spare: spare[quietIndex],
    quietHour: hours[quietIndex],
    peakHour: hours[arrivals.indexOf(Math.max(...arrivals))],
  };
}
export type Forecast = ReturnType<typeof forecast>;
