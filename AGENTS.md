# Instructions for coding agents

[CONTRIBUTING.md](CONTRIBUTING.md) holds this repository's conventions. Read it before branching, committing or opening a pull request; this file adds only what an agent tends to miss.

## Branches and pull requests

- Before opening a pull request, check that the branch name, the title and every commit match CONTRIBUTING.md's "Branches and pull requests" and "Commit messages", and compare with recent ones: `gh pr list --state merged --limit 5`.
- A pull request's title follows the commit message rules (`fix: …`, `docs: …`) and describes everything in it.
- One topic per pull request. If the work grows beyond the branch's name, open a new branch for the new topic rather than adding to it.
- A release pull request holds only the version bump and the CHANGELOG entry (CONTRIBUTING.md, "Releases"). Fixes and docs reach `main` in their own pull requests first.
- Branch every pull request from `main`; don't stack pull requests on each other.
- Never merge a pull request, push to `main`, force-push or push a tag unless the maintainer asks.
- No `Co-Authored-By` trailers or other tool attribution in commits or pull requests.

## Before pushing

Run `npm test`, `npx biome check .` and `npm run types`; the committed `types/` must match the source (`git diff --exit-code types`).

## Output stability

A patch release never changes composed designs or rendered SVG. If the snapshot tests fail, the change alters output: don't refresh the snapshots (`npm run snapshot`) unless that is intended and the change is going into a minor release.

## Planning

CONTRIBUTING.md's "Planning" describes how releases are planned from stories.

- Don't mark your own work as done: show the maintainer the output of the story's check script and the diff that deletes the app's bookkeeping.
- Before changing a stored format or the shape of a call, write a model note and get it approved.
- If an issue doesn't answer something that changes behaviour or the API, stop and report it; don't decide.
- Don't write implementation issues ahead of building, and don't give an issue a Questions section.
