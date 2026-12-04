// Patch 89 (ticket 141): the loyalty gain shown in the QR menu.
import type { LoyaltyOffer } from './api'

type T = (
  key: 'loyalty_stamp' | 'loyalty_point_one' | 'loyalty_points',
  params?: Record<string, string | number>,
) => string

/** "+10 points" / "+1 tampon", or null when a points estimate cannot be given (no total yet). Rounded down, like
 * ERPNext's collection (amount spent / amount per point). */
export function loyaltyGain(offer: LoyaltyOffer, total: number, t: T): string | null {
  if (offer.mode === 'stamps') return t('loyalty_stamp')
  if (!offer.amount_per_point || total <= 0) return null
  const points = Math.floor(total / offer.amount_per_point)
  if (points <= 0) return null
  return points === 1 ? t('loyalty_point_one') : t('loyalty_points', { n: points })
}
