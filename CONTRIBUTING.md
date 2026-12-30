# Contributing to iNoti

For a ready-to-use download, see [Install iNoti](README.md#installing-inoti). This guide covers the code on `main`. The [changelog](CHANGELOG.md) explains how it differs from the Chrome Web Store and the packaged ZIP.

## Build and check the extension

Use Node.js 22.13 or newer within 22.x and npm 10 or 11. The Node version is set in `.nvmrc`. Check your versions with `node --version` and `npm --version`.

```sh
git clone https://github.com/gwan-kib/iNoti.git
cd iNoti
npm ci
npm run check
```

| Command | What it checks |
| --- | --- |
| `npm run lint` | ESLint, with warnings treated as failures |
| `npm run typecheck` | TypeScript without emitting files |
| `npm test` | One Vitest run using synthetic fixtures and mocked Chrome APIs |
| `npm run build` | Five production builds in `dist/` |
| `npm run check` | All four steps in order, stopping on failure |
| `npm run dev` | Local UI preview with hot reload |

Use `npm ci` for the locked dependencies. When changing dependencies, commit both package files. Keep generated `dist/` and `node_modules/` out of Git. CI runs the four checks on pushes to `main` and PRs targeting it. Check the Actions run separately.

## Choose a test environment

**Layout and styles.** Run `npm run dev` and open [the local tester](http://127.0.0.1:5173/src/dev-testing/index.html). The page includes the popup, panel and overlay previews. CSS updates in place. A script or HTML reload may require another **Open PiP** click. Stop Vite with Ctrl+C.

**Real settings and audio.** After the build, open `chrome://extensions` in desktop Chrome 123+, enable **Developer mode**, choose **Load unpacked** and select `dist/`. Disable any other iNoti copy in that profile. Check the extension card for errors. Follow the [tester guide](dev-testing/README.md) to open the extension page. The popup shortcut is disabled by default.

**Live detection.** Reload the unpacked extension after each rebuild, then refresh the student and tester tabs. Use one signed-in [iClicker Student](https://student.iclicker.com/) tab and a controlled class. Start on the waiting screen. A poll already active at page load establishes a baseline. Run the [browser checks](docs/TESTING.md) before claiming live compatibility.

## Working on a change

The solo workflow uses `main` by default. Issues, branches and PRs are optional. Inspect the working tree, keep each change focused and preserve other work. Explain non-obvious timing, lifecycle and deduplication decisions in comments. Run `npm run check` for code changes and record what you actually tested.

| If you change… | Update these documents |
| --- | --- |
| Student setup or features | [README](README.md) and [changelog](CHANGELOG.md), distinguishing packaged and unreleased features |
| Build, dependencies or fixtures | This guide, [testing](docs/TESTING.md) and the [tester guide](dev-testing/README.md) as applicable |
| Components, messages or state | [Architecture](docs/ARCHITECTURE.md) and [decisions](docs/DECISIONS.md) |
| Routes, selectors, deduplication or recovery | [Detection](docs/DETECTION_STRATEGY.md), fixtures and browser checks |
| Permissions, hosts or data handling | Manifest, [privacy policy](docs/PRIVACY.md), decisions, and any affected student instructions |

Document the need for new access and the narrower alternatives considered. Use synthetic evidence. Keep real class identifiers, answers, credentials and raw page captures out of the repository and issue tracker. Save sanitized local notes in `dev-testing/logs/`. For documentation changes, check links, labels, build availability and `git diff --check`.

## Before updating a download

1. Compare the manifest, both package files, the packaged ZIP and the public listing. The version number alone cannot identify an unreleased build.
2. Run the [release checks](docs/TESTING.md#release-checklist) on the actual package. The ZIP must open directly to `manifest.json` and the compiled files.
3. Attach `inoti-<version>.zip` to the GitHub release. Keep the README linked to `/releases/latest` and check it while signed out. Update the changelog and any changed setup steps. A push to `main` leaves both the ZIP and the Chrome Web Store listing unchanged unless they are updated separately.

See [AGENTS.md](AGENTS.md) for project conventions and [the pull request template](.github/pull_request_template.md) for optional review notes.
