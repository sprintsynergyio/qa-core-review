# Standalone binary

For projects without Node. The binary is one file with Node and qa-core-review inside it, built
with Node's single executable applications feature. It reviews tests in every language the npm
package does, gives the same `report.json`, and needs nothing else on the machine (git only for
`--diff` and `--staged`).

## Downloads

Each release on GitHub (https://github.com/sprintsynergyio/qa-core-review/releases) has:

| File | For |
| --- | --- |
| `qa-core-review-<version>-linux-x64` | Linux on Intel or AMD |
| `qa-core-review-<version>-linux-arm64` | Linux on ARM |
| `qa-core-review-<version>-darwin-arm64` | macOS on Apple silicon |
| `qa-core-review-<version>-darwin-x64` | macOS on Intel |
| `qa-core-review-<version>-win-x64.exe` | Windows |
| `SHA256SUMS` | The checksum of every file above |

The macOS binaries are signed ad hoc (`codesign --sign -`). The Windows binary is not signed in
v0.1, so Windows SmartScreen may ask before the first run.

## Install on Linux or macOS

Download the binary and the checksums, check the binary, then put it on your `PATH`. Set
`VERSION` and `TARGET` first (for example `0.1.0` and `linux-x64`).

```bash
VERSION=0.1.0 TARGET=linux-x64
BASE=https://github.com/sprintsynergyio/qa-core-review/releases/download/v$VERSION
FILE=qa-core-review-$VERSION-$TARGET
curl -fLO "$BASE/$FILE" && curl -fLO "$BASE/SHA256SUMS"
sha256sum -c --ignore-missing SHA256SUMS    # macOS: shasum -a 256 -c --ignore-missing SHA256SUMS
chmod +x "$FILE" && mkdir -p ~/.local/bin && mv "$FILE" ~/.local/bin/qa-core-review
qa-core-review --version
```

The checksum line must say `OK`. If it does not, delete the file and do not run it. If
`~/.local/bin` is not on your `PATH`, add `export PATH="$HOME/.local/bin:$PATH"` to your shell
profile. On macOS, a file downloaded with a browser (not `curl`) is quarantined; remove the mark
with `xattr -d com.apple.quarantine ~/.local/bin/qa-core-review`.

## Install on Windows (PowerShell)

```powershell
$Version = '0.1.0'
$Base = "https://github.com/sprintsynergyio/qa-core-review/releases/download/v$Version"
$File = "qa-core-review-$Version-win-x64.exe"
Invoke-WebRequest "$Base/$File" -OutFile $File; Invoke-WebRequest "$Base/SHA256SUMS" -OutFile SHA256SUMS
$Expected = ((Select-String -Path SHA256SUMS -Pattern $File -SimpleMatch).Line -split '\s+')[0]
if ((Get-FileHash $File -Algorithm SHA256).Hash -ne $Expected) { throw 'Checksum does not match. Delete the file.' }
New-Item -ItemType Directory -Force "$env:LOCALAPPDATA\qa-core-review" | Out-Null
Move-Item -Force $File "$env:LOCALAPPDATA\qa-core-review\qa-core-review.exe"
```

Then add `%LOCALAPPDATA%\qa-core-review` to your user `Path` (Settings, System, About, Advanced
system settings, Environment Variables, select `Path` under your user, Edit, New), open a new
terminal and run `qa-core-review --version`.

## Use

The binary takes the same commands and flags as `npx qa-core-review`:

```bash
qa-core-review                      # review the tests in this folder
qa-core-review review --diff origin/main
qa-core-review ui
qa-core-review init --claude        # the Claude Code hooks call the binary on PATH
```

## Build it yourself

The binary is built for the machine you are on, with the Node you run (Node 22 is what the
releases use):

```bash
npm ci
npm run binary:build     # writes build-bin/qa-core-review-<version>-<target>
npm run binary:smoke     # builds it, runs it with no Node on PATH and compares report.json with npm
```

`scripts/build-sea.mjs` bundles `dist/cli.js` with esbuild into one CommonJS file, embeds the
grammars, the review page, the schemas, the templates, the skill and the parser's own
WebAssembly file as SEA assets, copies the Node binary and injects the blob with postject. On
macOS it removes the Node signature first and signs the result ad hoc. `src/assets.ts` reads the
embedded assets when the process is the binary, so nothing is read from disk next to it.
