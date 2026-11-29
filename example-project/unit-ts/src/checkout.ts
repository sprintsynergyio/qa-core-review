import { charge } from './payment-gateway';

export async function pay(total: number, card: string): Promise<{ status: string; reference: string }> {
  const result = await charge(card, Math.round(total * 100));
  if (!result.ok) throw new Error('card declined');
  return { status: 'paid', reference: result.reference };
}
