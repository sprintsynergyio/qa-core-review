export interface Item {
  sku: string;
  price: number;
}

export class Cart {
  readonly items: Item[] = [];

  add(item: Item): void {
    if (item.price < 0) throw new Error('price must not be negative');
    this.items.push(item);
  }

  remove(sku: string): void {
    const index = this.items.findIndex((item) => item.sku === sku);
    if (index >= 0) this.items.splice(index, 1);
  }

  total(): number {
    return this.items.reduce((sum, item) => sum + item.price, 0);
  }
}
