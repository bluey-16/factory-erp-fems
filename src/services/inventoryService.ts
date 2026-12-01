import { InventoryBalance } from '../types/erp';

/**
 * Calculates net usable/available stock based on Section 3.4 of Smart Lab Solutions proposal:
 * Available = Physical On Hand - Reserved - Quarantined - Damaged/Blocked - Expired
 */
export function calculateAvailableStock(balance: {
  onHand: number;
  reserved?: number;
  quarantined?: number;
  blocked?: number;
  expired?: number;
}): number {
  const onHand = balance.onHand || 0;
  const reserved = balance.reserved || 0;
  const quarantined = balance.quarantined || 0;
  const blocked = balance.blocked || 0;
  const expired = balance.expired || 0;
  return Math.max(0, onHand - reserved - quarantined - blocked - expired);
}

/**
 * Validates whether an inventory lot is eligible for production issue (non-quarantined, non-expired, non-blocked)
 */
export function isLotEligibleForIssue(balance: InventoryBalance): boolean {
  if (balance.quarantined && balance.quarantined > 0) return false;
  if (balance.blocked && balance.blocked > 0) return false;
  if (balance.expiryDate) {
    const today = new Date().toISOString().split('T')[0];
    if (balance.expiryDate < today) return false;
  }
  return balance.onHand > 0;
}
