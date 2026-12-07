// C#/.NET: which projects and files the dotnet adapter claims (SPEC.md Sections 7.4 and 9.4).
// A `.csproj` is read as text for its package references. `dotnet` is never run.
import { detectFromMarkers } from '../../detect/markers.js';
import type { AdapterProfile, ProjectMarker } from '../types.js';

const PROJECT_FILES = ['*.csproj', 'Directory.Packages.props'];
const declares = (...names: string[]): ProjectMarker[] => names.flatMap((contains) => PROJECT_FILES.map((file) => ({ file, contains })));

export const dotnetProfile: AdapterProfile = {
  id: 'dotnet',
  tier: 2,
  languages: ['csharp'],
  extensions: ['.cs'],
  frameworks: [
    { id: 'nunit', role: 'runner', displayName: 'NUnit', projectMarkers: declares('NUnit'), fileMarkers: ['NUnit.Framework'] },
    { id: 'xunit', role: 'runner', displayName: 'xUnit', projectMarkers: declares('xunit', 'xunit.v3'), fileMarkers: ['Xunit'] },
    { id: 'mstest', role: 'runner', displayName: 'MSTest', projectMarkers: declares('MSTest.TestFramework', 'MSTest', 'MSTest.Sdk'), fileMarkers: ['Microsoft.VisualStudio.TestTools.UnitTesting'] },
    { id: 'playwright-dotnet', role: 'library', displayName: 'Playwright for .NET', projectMarkers: declares('Microsoft.Playwright', 'Microsoft.Playwright.NUnit', 'Microsoft.Playwright.MSTest', 'Microsoft.Playwright.Xunit'), fileMarkers: ['Microsoft.Playwright'] },
    { id: 'selenium', role: 'library', displayName: 'Selenium', projectMarkers: declares('Selenium.WebDriver'), fileMarkers: ['OpenQA.Selenium'] },
  ],
  // Test projects are often named `*.Tests`, `*.UnitTests` or `*.IntegrationTests`, and xUnit
  // classes are often named `*Facts`. Every `.cs` file in such a folder is read; helpers and page
  // objects there give no tests.
  defaultInclude: ['**/*Tests.cs', '**/*Test.cs', '**/*Facts.cs', '**/*Tests/**/*.cs', '**/*Test/**/*.cs'],
  // Build output holds generated code (`GlobalUsings.g.cs`, `AssemblyInfo.cs`), never tests.
  defaultExclude: ['**/bin/**', '**/obj/**'],
  languageOf: () => 'csharp',
  // A project is the folder of a `.csproj`. A solution file or central package file makes one only when no `.csproj` is at or below it.
  detectProject(probe) {
    if (!probe.hasFile('Directory.Packages.props') && probe.list('*.csproj', 1).length === 0 && probe.list('*.sln', 1).length === 0) return null;
    if (probe.list('*.csproj', 1).length === 0 && probe.list('**/*.csproj', 1).length > 0) return null;
    return detectFromMarkers(probe, dotnetProfile, { manifests: ['*.csproj'], weakManifests: ['*.sln', 'Directory.Packages.props'] });
  },
};
