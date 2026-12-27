import { FeePaidBy, MarginType, RoundingMode } from "@prisma/client";

export interface MarginRuleInput {
  costPrice: number;
  globalMarginType: MarginType;
  globalMarginValue: number;
  globalRoundingMode: RoundingMode;
  categoryMarginType?: MarginType | null;
  categoryMarginValue?: number | null;
  categoryRoundingMode?: RoundingMode | null;
  productMarginType?: MarginType | null;
  productMarginValue?: number | null;
}

export function roundUpPrice(amount: number, mode: RoundingMode): number {
  const clean = Math.max(0, amount);
  switch (mode) {
    case "UP_100":
      return Math.ceil(clean / 100) * 100;
    case "UP_500":
      return Math.ceil(clean / 500) * 500;
    case "UP_1000":
      return Math.ceil(clean / 1000) * 1000;
    default:
      return Math.round(clean);
  }
}

export function calculateSellPrice(input: MarginRuleInput): number {
  const marginType = input.productMarginType ?? input.categoryMarginType ?? input.globalMarginType;
  const marginValue =
    input.productMarginValue !== null && input.productMarginValue !== undefined
      ? input.productMarginValue
      : input.categoryMarginValue !== null && input.categoryMarginValue !== undefined
      ? input.categoryMarginValue
      : input.globalMarginValue;

  const roundingMode = input.categoryRoundingMode ?? input.globalRoundingMode;

  const raw =
    marginType === "PERCENT"
      ? input.costPrice * (1 + marginValue / 100)
      : input.costPrice + marginValue;

  return roundUpPrice(raw, roundingMode);
}

export function getEffectiveProductPrice(product: {
  sellPrice: number | string | { toString(): string };
  promoPrice?: number | string | { toString(): string } | null;
  promoEndsAt?: Date | null;
}): { effectivePrice: number; originalPrice: number; isPromo: boolean } {
  const original = Number(product.sellPrice);
  const promo = product.promoPrice !== null && product.promoPrice !== undefined ? Number(product.promoPrice) : null;
  const promoActive =
    promo !== null &&
    promo > 0 &&
    promo < original &&
    (!product.promoEndsAt || new Date(product.promoEndsAt).getTime() > Date.now());

  return {
    effectivePrice: promoActive ? promo : original,
    originalPrice: original,
    isPromo: promoActive,
  };
}

export function calculatePaymentFee(
  amount: number,
  channel: { feeFlat: number | string | { toString(): string }; feePercent: number | string | { toString(): string }; feePaidBy: FeePaidBy; code: string }
): { feeMerchant: number; feeCustomer: number; totalFee: number } {
  const flat = Number(channel.feeFlat ?? 0);
  const percent = Number(channel.feePercent ?? 0);
  let totalFee = Math.round(flat + (amount * percent) / 100);

  // Tripay rule: OVO, SHOPEEPAY, DANA minimum fee Rp 1.000 when percentage applies
  if (["OVO", "SHOPEEPAY", "DANA"].includes(channel.code.toUpperCase()) && totalFee > 0 && totalFee < 1000) {
    totalFee = 1000;
  }

  if (channel.feePaidBy === "MERCHANT") {
    return { feeMerchant: totalFee, feeCustomer: 0, totalFee };
  }
  return { feeMerchant: 0, feeCustomer: totalFee, totalFee };
}
