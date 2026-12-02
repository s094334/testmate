export const PLATFORM_FEE_RATE = 0.15

// The fee is rounded to whole dollars and the tester gets the rest, so the
// two always add up to the amount
export function payoutOf(amount: number) {
  const platformFee = Math.round(amount * PLATFORM_FEE_RATE)
  return { platformFee, payout: amount - platformFee }
}
