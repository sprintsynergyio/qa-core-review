import { describe, expect, it } from 'vitest';
import { loadConfig } from './config';

describe('loadConfig', () => {
  it('reads the API url from the environment', () => {
    process.env.SHOP_API_URL = 'https://api.example.test';
    expect(loadConfig().apiUrl).toBe('https://api.example.test');
  });

  it('uses the default page size', () => {
    const config = loadConfig();
    expect(config.pageSize).toBe(20);
  });

  it('matches the default config', () => {
    expect(loadConfig()).toMatchInlineSnapshot();
  });

  it('uses the default page size', () => {
    const config = loadConfig();
    expect(config.pageSize).toBe(20);
  });
});
