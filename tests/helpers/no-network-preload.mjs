// Loaded with `node --import` by the LLM privacy test. Every way out of the process to the
// network throws, and each attempt is written to the file named by QCR_NETWORK_LOG first, so
// a call is seen even when the code under test catches the error.
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import { syncBuiltinESMExports } from 'node:module';

const blocked = (what) => (...args) => {
  const target = typeof args[0] === 'string' || args[0] instanceof URL ? String(args[0]) : JSON.stringify(args[0] ?? null);
  fs.appendFileSync(process.env.QCR_NETWORK_LOG, `${what} ${target}\n`);
  throw new Error(`network call in a run that must make none: ${what} ${target}`);
};
globalThis.fetch = blocked('fetch');
net.Socket.prototype.connect = blocked('net.connect');
for (const module of [http, https]) {
  module.request = blocked('request');
  module.get = blocked('get');
}
syncBuiltinESMExports();
