// PHP: which projects and files the php adapter claims (SPEC.md Sections 7.4 and 9.4).
// `composer.json` is read for its require and require-dev lists. Composer and PHP are never run.
import { detectFromMarkers } from '../../detect/markers.js';
import type { AdapterProfile, ProjectMarker } from '../types.js';

const COMPOSER = 'composer.json';
const requires = (...names: string[]): ProjectMarker[] => names.map((contains) => ({ file: COMPOSER, contains }));

/** The package names under `require` and `require-dev`. Null when the file is not valid JSON, so its text is searched instead. */
function dependencyNames(_file: string, text: string): string[] | null {
  try {
    const manifest = JSON.parse(text) as { require?: Record<string, unknown>; 'require-dev'?: Record<string, unknown> };
    return [...Object.keys(manifest.require ?? {}), ...Object.keys(manifest['require-dev'] ?? {})];
  } catch {
    return null;
  }
}

export const phpProfile: AdapterProfile = {
  id: 'php',
  tier: 2,
  languages: ['php'],
  extensions: ['.php'],
  frameworks: [
    // Laravel and Symfony test cases extend PHPUnit's TestCase, so their projects are PHPUnit projects.
    {
      id: 'phpunit', role: 'runner', displayName: 'PHPUnit',
      projectMarkers: [...requires('phpunit/phpunit', 'laravel/framework', 'symfony/phpunit-bridge'), { file: 'phpunit.xml' }, { file: 'phpunit.xml.dist' }],
      fileMarkers: ['PHPUnit\\Framework\\TestCase'],
    },
    { id: 'selenium', role: 'library', displayName: 'Selenium (php-webdriver, Panther, Dusk)', projectMarkers: requires('php-webdriver/webdriver', 'facebook/webdriver', 'symfony/panther', 'laravel/dusk'), fileMarkers: ['Facebook\\WebDriver'] },
  ],
  // PHPUnit runs `*Test.php` files by default. Every other file in a test folder is read too: base test
  // cases, traits and page objects give no tests, and Pest or Codeception files there are listed for LLM review.
  defaultInclude: ['**/*Test.php', '**/tests/**/*.php', '**/Tests/**/*.php', '**/test/**/*.php'],
  defaultExclude: ['**/vendor/**'],
  languageOf: () => 'php',
  detectProject: (probe) => detectFromMarkers(probe, phpProfile, { manifests: [COMPOSER], weakManifests: ['phpunit.xml', 'phpunit.xml.dist'], dependencyNames }),
};
