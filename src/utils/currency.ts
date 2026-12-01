/**
 * Centralized Currency Utility for Ethiopian Birr (ETB / br)
 */

export const CURRENCY_CODE = 'ETB';
export const CURRENCY_SYMBOL = 'br';

/**
 * Formats a number as Ethiopian Birr (e.g., "1,250.00 br" or "1.420 br")
 */
export function formatCurrency(amount: number, decimals: number = 2): string {
  const val = Number(amount || 0);
  return `${val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })} br`;
}

/**
 * Formats currency with ETB prefix / suffix (e.g. "ETB 1,250.00 (br)")
 */
export function formatETBWithCode(amount: number, decimals: number = 2): string {
  const val = Number(amount || 0);
  return `ETB ${val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })} (br)`;
}

/**
 * Returns compact currency representation (e.g., "1.2k br" or "3.5M br")
 */
export function formatCompactCurrency(amount: number): string {
  const val = Number(amount || 0);
  if (Math.abs(val) >= 1_000_000) {
    return `${(val / 1_000_000).toFixed(1)}M br`;
  }
  if (Math.abs(val) >= 1_000) {
    return `${(val / 1_000).toFixed(1)}k br`;
  }
  return `${val.toFixed(2)} br`;
}
