import {
  CURRENCIES,
  DEFAULT_CURRENCY,
  type CurrencyCode,
} from "./types";

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return (
    typeof value === "string" &&
    CURRENCIES.some((currency) => currency.code === value)
  );
}

export function normalizeCurrency(value: unknown): CurrencyCode {
  return isCurrencyCode(value) ? value : DEFAULT_CURRENCY;
}

export function getCurrency(value: unknown) {
  const code = normalizeCurrency(value);
  return (
    CURRENCIES.find((currency) => currency.code === code) ?? CURRENCIES[0]
  );
}

export function currencySymbol(value: unknown): string {
  return getCurrency(value).symbol;
}

export function currencyName(value: unknown): string {
  return getCurrency(value).name;
}
