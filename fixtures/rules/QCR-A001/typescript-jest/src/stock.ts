// The code under test. It throws on bad input, like most code does. That does not make a call to it a check.
export class Stock {
  private readonly counts = new Map<string, number>();

  add(sku: string, count: number): void {
    if (count <= 0) throw new Error('count must be positive');
    this.counts.set(sku, (this.counts.get(sku) ?? 0) + count);
  }

  count(sku: string): number {
    return this.counts.get(sku) ?? 0;
  }
}
