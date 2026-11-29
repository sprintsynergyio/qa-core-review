// Loaded with `node --import` by the hook tests: makes every child process fail with an error
// the CLI does not expect, so the "internal error, exit 0" path of the hooks is checked end to end.
import childProcess from 'node:child_process';
import { syncBuiltinESMExports } from 'node:module';

childProcess.spawnSync = () => {
  throw new TypeError('boom from the spawn crash preload');
};
syncBuiltinESMExports();
