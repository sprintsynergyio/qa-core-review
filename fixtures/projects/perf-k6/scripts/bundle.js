import { readFileSync } from 'node:fs';

console.log(readFileSync('load/checkout.js', 'utf8').length);
