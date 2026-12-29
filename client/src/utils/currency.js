export const IRR_PER_UNIT = { IRR: 1, USD: 2914000, EUR: 3113000, GBP: 3728500, TRY: 56500, AED: 793500 };

export const parseCurrencyAmount = (value) => {
  const normalized = String(value ?? "").replace(/[\s,،/٬]/g, "").replace(/[^0-9.]/g, "");
  const number = Number(normalized);
  return Number.isFinite(number) ? number : NaN;
};

export const toIRR = (amount, currency = "IRR") => {
  const rate = IRR_PER_UNIT[currency] || 1;
  return Math.round(Number(amount) * rate);
};

export const fromIRR = (amountIrr, currency = "IRR") =>
  Number(amountIrr || 0) / (IRR_PER_UNIT[currency] || 1);

export const formatGrouped = (value, digits = 0) => {
  const number = Number(value || 0);
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  }).format(number).replace(/,/g, "/");
};

export const formatCurrencyFromIRR = (amountIrr, currency = "IRR") => {
  const value = fromIRR(amountIrr, currency);
  return formatGrouped(value, currency === "IRR" ? 0 : 2) + " " + currency;
};

export const formatCurrencyInput = (value, currency = "IRR") => {
  const raw = String(value ?? "").replace(/[^\d.]/g, "");
  const [whole = "", ...fractionParts] = raw.split(".");
  const grouped = whole ? new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number(whole)).replace(/,/g, "/") : "";
  if (currency === "IRR") return grouped;
  const fraction = fractionParts.join("").slice(0, 2);
  return raw.includes(".") ? grouped + "." + fraction : grouped;
};

export const DEMO_MIN_USD = 5;
export const DEMO_DEPOSIT_MIN_USD = 2;
export const DEMO_MAX_USD = 500;
export const demoAmountBounds = (currency = "USD") => ({
  min: fromIRR(DEMO_MIN_USD * IRR_PER_UNIT.USD, currency),
  max: fromIRR(DEMO_MAX_USD * IRR_PER_UNIT.USD, currency)
});
export const isDemoAmountInRange = (amount, currency = "USD") => {
  const value = Number(amount);
  const { min, max } = demoAmountBounds(currency);
  return Number.isFinite(value) && value >= min && value <= max;
};

export const DEMO_FEE_RATE = 0.02;
export const demoFeeIRR = (grossAmountIRR) => Math.round(Number(grossAmountIRR || 0) * DEMO_FEE_RATE);
export const demoNetAfterFeeIRR = (grossAmountIRR) => Math.max(0, Math.round(Number(grossAmountIRR || 0) - demoFeeIRR(grossAmountIRR)));

export const demoDepositAmountBounds = (currency = "USD") => ({
  min: fromIRR(DEMO_DEPOSIT_MIN_USD * IRR_PER_UNIT.USD, currency),
  max: fromIRR(DEMO_MAX_USD * IRR_PER_UNIT.USD, currency)
});
export const isDemoDepositAmountInRange = (amount, currency = "USD") => {
  const value = Number(amount);
  const { min, max } = demoDepositAmountBounds(currency);
  return Number.isFinite(value) && value >= min && value <= max;
};
