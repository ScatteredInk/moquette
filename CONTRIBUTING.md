# Contributing to moquette

## Issues

- Report a bug or ask for a feature with the issue templates. A bug report needs the smallest config and draw call that show the problem; a design from `compose` with the layout name and size reproduces a drawing exactly.
- Milestones (`0.1.1`, `0.2`, …) mark the release an issue is planned for. An issue without a milestone isn't scheduled.
- The `changes output` label marks issues whose fix changes composed designs or rendered SVG. These can't go in a patch release (see [Output stability](#output-stability)).

## Planning

- moquette is developed through applications that use it as people do. Each has its own stories. A moquette story comes from an application story the library can't yet serve, and its check is a script in that application.
- A release milestone is a set of moquette stories, each an issue labelled `story`, with its check: which application, and what would fail it.
- A story is closed when its check passes against `main` and the app's own code for that job (its bookkeeping) has been deleted. A story that no app exercises is deferred, not built. A story is closed whole; any part that is deferred becomes a separate story.
- The CLI keeps a series in files, with no code. A story that changes what can be done to a stored look or collection includes its CLI part, checked on the records series in moquette's CI (`examples/records.collection.json`, `test/cli-records.test.js`). Calls that only make sense inside an application's code, such as `geometry`, stay out of the CLI.
- A change to a stored format (look, item, design) or to the shape of a call starts with a decision: a short note, checked by the maintainer before building, saying what changes, the model and why, before and after, the rules, and the check.
- Implementation issues are short, written just before building, and link their stories. They carry no open questions; questions are settled with the maintainer first.
- Work is built on `main` in small pull requests. Unreleased `main` may change freely. A release is tagged when its milestone's stories are closed.
- A decision is reopened only when a story's check fails.

## Development

Requires Node 20 or later. Bun and Deno are needed only for `npm run test:engines`.

```sh
npm ci
npm test                       # Node
npm run test:engines           # Node, Bun and Deno
npm run lint                   # Biome's lint rules
npm run format                 # format the code with Biome
npm run snapshot               # re-pin the drawing snapshots after an intended change
npm run types                  # regenerate types/ from the JSDoc
npm run reference              # regenerate docs/reference/looks.md from the JSDoc
npm run docs:dev               # the documentation site, locally
node examples/make-configs.mjs # rebuild the example configs in examples/
node scripts/readme-images.mjs # redraw the README's pictures
```

pre-commit runs the repository's checks before each commit (whitespace, final newlines, YAML, a secret scan) and checks each commit message against the rules below. Install it once with `pipx install pre-commit` (or `pip install pre-commit`), then run `pre-commit install` in the repository. CI runs the same checks on every push, and checks the commit messages of every pull request.

## Branches and pull requests

- Branch from `main`. Name the branch `type/issue-number-description`, e.g. `fix/42-pinned-contrast` or `feat/57-per-item-sizes`; without an issue, `type/description`, e.g. `ci/release-workflow`. The types are those of the commit messages below.
- Open a pull request into `main`. CI must pass before it can be merged; changes reach `main` only by pull request.
- A pull request's title follows the commit message rules below (`fix: …`, `docs: …`) and describes the whole pull request.
- If the pull request resolves an issue, say so in its description with `Closes #N`; GitHub closes the issue when the pull request is merged.
- Pull requests are merged with "Rebase and merge", so `main` has a linear history without merge commits. The branch is deleted when the pull request is merged.
- Code is formatted by Biome (two-space indents, otherwise Biome's defaults). The pre-commit hook formats the files you commit; CI checks every file. Commits that only reformat are listed in `.git-blame-ignore-revs`, so `git blame` skips them; GitHub uses it automatically, and locally run `git config blame.ignoreRevsFile .git-blame-ignore-revs` once.
- Keep a pull request to one topic. If it changes the drawing snapshots, say which drawings changed and why.

## Commit messages

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/):

```
type(optional scope): description

Optional body, wrapped at 72 characters, saying what changed and why.
```

- Types: `feat` (a new feature), `fix` (a bug fix), `docs`, `ci`, `refactor` (no change in behaviour), `test`, `chore` (housekeeping, such as dependency updates).
- The title is at most 50 characters, in the imperative or as a plain statement, without a full stop.
- A change that breaks compatibility is marked with `!` after the type (`feat!: …`) and a `BREAKING CHANGE:` line in the body.
- [gitlint](https://jorisroovers.com/gitlint/) checks these rules (configured in `.gitlint`), locally through pre-commit and in CI for pull requests.

## Output stability

A design always draws the same, so users save designs and compare drawings. Versions follow semantic versioning, with one addition, described in [CHANGELOG.md](CHANGELOG.md):

- A patch release (0.1.0 → 0.1.1) never changes composed designs or rendered SVG.
- Any change that does is a minor release before 1.0, and a major release after.
- A new feature (a call, an option, a node or a dependency) goes in a minor release; a patch holds fixes and documentation.

The snapshot tests (`test/catalogue.snapshot.json`, `test/draw.snapshot.json`, `test/perturb.snapshot.json`) pin rendered output. If a change moves them, it changes output: refresh them with `npm run snapshot` only when that is intended, and say which drawings changed and why in the pull request; the release's changelog entry records it.

## Writing

- British spelling in documentation, messages and option names. American spellings of option names are accepted as aliases.
- The documentation states facts, types and defaults, without marketing language.
- Terms: a **series** is the thing a user makes, and the everyday word for it; an **item** is one thing in a series; a **collection** is a series as data, a list of items in the series' order (never "sequence"); a **look** is what every item in a series shares, and the object given to `createGenerator` (the CLI reads it from a config file); a **layout** is one format an item is drawn in; a **design** is one item's choices; a **draft** is an item without a design; **patterns** fill regions (never "recipes"); **slots** are the colour, pattern and window slots that layouts and patterns refer to; **motifs** and **windows** are shapes; an item's pictures are **images**, not photos, unless they are photos.

## Changelog

`CHANGELOG.md` follows [Common Changelog](https://common-changelog.org/), with one addition for output stability.

- The changelog says what changed between versions, for people who use the package. It doesn't repeat the documentation: how a call works, its options and the errors it gives belong there.
- The entry is written in the release pull request. There is no Unreleased section.
- Each release has a heading with its version and date: `## 0.2.0 - 2026-12-05`.
- Under the heading, a line says whether composed designs and rendered SVG change, and which snapshot files changed and why.
- Changes are grouped under `### Changed`, `### Added`, `### Removed` and `### Fixed`, in that order. Empty groups are left out.
- One line per change, in the imperative ("Add", "Store", "Fix"), naming the call, option or CLI command. Related changes are merged into one line.
- A change that breaks compatibility begins with `**Breaking:**` and comes first in its group.
- Each line ends with a link to the pull request that made the change.
- Documentation, CI, test and tooling changes aren't listed: the documentation site deploys from `main`.

## Releases

Maintainers release by pull request and tag:

1. Bump the version in `package.json` and `src/version.js` and add the release to `CHANGELOG.md`, in a pull request of its own (`chore: release 0.1.1`). The changes being released reach `main` in their own pull requests first. The changelog entry follows "Changelog" above.
2. Once it's merged and CI is green on `main`, check the release's documentation at `/moquette/next/`, then tag the merged commit (`git tag -a v0.1.1 -m "moquette 0.1.1"`) and push the tag. Tag the release pull request's commit, even if other commits have reached `main` since; they wait for the next release. macOS jobs that GitHub cancelled before they started, for lack of a runner, don't hold up the tag: run `npm run test:engines` on a Mac at that commit instead. A macOS test that fails does.
3. The release workflow (`.github/workflows/release.yml`) checks the tag against `package.json`, runs the tests on Linux and Windows and stages the package on npm with trusted publishing.
4. A maintainer approves the staged version with 2FA, on npmjs.com or with `npm stage approve <id>` (`npm stage list moquette` gives the id); it is published then.

## Documentation site

The site documents the latest release; `main` is published beside it as a preview. The docs workflow (`.github/workflows/pages.yml`) builds both on every push to `main`, on a pushed tag and when started by hand:

- `/moquette/`: the newest `v*` tag.
- `/moquette/next/`: `main`, with a notice on every page that it describes unreleased changes.

The build also publishes each page as markdown beside its HTML, at the same path ending in `.md`, and `llms.txt` at the root, which lists them (`docs/.vitepress/plain.js`).

A documentation change merged into `main` appears under `next/` at once, and at the root with the next release. A fix to the released documentation that can't wait goes out in a patch release. After tagging a release, check the root.

## Licence

moquette is released under the MIT licence. Contributions are accepted under the same licence.
