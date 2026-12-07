// Which projects and files the Go adapter claims (SPEC.md Sections 7.4 and 9.4). `go.mod` is
// read as text for the testify module. The go tool is never run.
import { detectFromMarkers } from '../../detect/markers.js';
import type { AdapterProfile } from '../types.js';
import { TESTIFY_PACKAGE } from './vocab.js';

export const goProfile: AdapterProfile = {
  id: 'go',
  tier: 2,
  languages: ['go'],
  extensions: ['.go'],
  frameworks: [
    // `go test` runs every Go test, so a module always has the runner.
    { id: 'go-testing', role: 'runner', displayName: 'Go testing', projectMarkers: [{ file: 'go.mod' }], fileMarkers: ['"testing"'] },
    { id: 'testify', role: 'library', displayName: 'testify', projectMarkers: [{ file: 'go.mod', contains: TESTIFY_PACKAGE }], fileMarkers: [`"${TESTIFY_PACKAGE}/`] },
  ],
  defaultInclude: ['**/*_test.go'],
  defaultExclude: ['**/vendor/**', '**/testdata/**'],
  languageOf: () => 'go',
  detectProject: (probe) => detectFromMarkers(probe, goProfile, { manifests: ['go.mod'] }),
};
