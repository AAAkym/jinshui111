const QUEUE_VOUCHERS = {
  S03: { label: '非遗手作 85 折体验券', rate: 0.85 },
  S04: { label: '复古市集满 60 减 10 元券', minimum: 60, amount: 10 },
} as const;

export type QueueSource = keyof typeof QUEUE_VOUCHERS;
type VoucherRule = (typeof QUEUE_VOUCHERS)[QueueSource];

export interface QueueVoucher {
  code: string;
  rule: VoucherRule;
  redeemed: boolean;
}

export function issueQueueVoucher(source: QueueSource, sequence: number): QueueVoucher {
  return {
    code: `${source === 'S03' ? 'YK' : 'JN'}-${String(sequence).padStart(3, '0')}`,
    rule: QUEUE_VOUCHERS[source],
    redeemed: false,
  };
}

export function getVoucherPayable(voucher: QueueVoucher, price: number): number | null {
  if (voucher.redeemed) return null;
  const { rule } = voucher;
  if ('rate' in rule) return Math.round(price * rule.rate);
  return price >= rule.minimum ? price - rule.amount : null;
}
