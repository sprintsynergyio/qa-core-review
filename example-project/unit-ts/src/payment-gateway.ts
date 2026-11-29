export async function charge(card: string, cents: number): Promise<{ ok: boolean; reference: string }> {
  const response = await fetch('https://api.example.test/charges', { method: 'POST', body: JSON.stringify({ card, cents }) });
  return (await response.json()) as { ok: boolean; reference: string };
}
