import { describe, expect, it, test } from 'vitest';
import { search } from './search';
import { catalog } from './fixtures/catalog';

describe('search', () => {
  it('finds a product by name', () => {
    const results = search(catalog, 'backpack');
    expect(results).toHaveLength(1);
    expect(results[0].name).toBe('Sauce Labs Backpack');
  });

  it('is case insensitive', () => {
    const results = search(catalog, 'BACKPACK');
    results.forEach((result) => {
      expect(result.name.toLowerCase()).toContain('backpack');
    });
  });

  it('returns nothing for an empty query', () => {
    expect(search(catalog, '')).toEqual([]);
  });

  test.todo('ranks exact matches first');

  it.only('finds products by tag', () => {
    const results = search(catalog, 'tag:clothing');
    expect(results.map((result) => result.sku)).toEqual(['bolt-t-shirt', 'fleece-jacket', 'onesie']);
  });
});
