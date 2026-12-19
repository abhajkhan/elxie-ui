# A reversible Git workflow for the ELXIE UI

Suppose you redesign Home, Adventure and Journal. A week later you want the original Adventure trail back, including its colors and avatars, while keeping the new Home and Journal. Save a baseline once, make small commits, then restore just the files or lines you want.

**Reference version** — On 17 December 2026, the checked-out `UI_prototype` commit was `c5af778fc69273142e46abc6144f39b4db13a99f` (greeting animation precedence over the connection popup). The examples use `ui-v1.0` and `ui-redesign` as proposed names. Writing this guide did not create either one. You can use `c5af778` directly wherever a command expects the baseline.

Run the commands from the repository root in Bash. Each section is a separate recipe. Read the conditions before running a block.

## Quick reference

| Goal | Start here |
| --- | --- |
| Preserve this exact version | [Create a baseline](#1-create-a-baseline) |
| Save one element while other edits are in progress | [Make focused commits](#2-make-focused-commits) |
| See the old design without changing files | [Compare versions](#3-compare-versions) |
| Restore a component or just a few lines | [Restore selectively](#4-restore-selectively) |
| Undo a committed change or recover work | [Recover from mistakes](#5-recover-from-mistakes) |
| Run both UIs side by side | [Use a second worktree](#6-use-a-second-worktree) |
| Bring in upstream changes or publish the redesign | [Sync and review](#7-sync-and-review) |

## 1. Create a baseline

A **commit** records a snapshot of tracked content. A **branch** points to the latest commit on a line of work. A **tag** gives a particular commit a stable name. Keep published baseline tags fixed and use a new name for each milestone.

```text
c5af778   ← ui-v1.0
   ├── UI_prototype at the start of the redesign
   └── ui-redesign → Home → Adventure → Journal → Restore Adventure
```

The earlier branches `backup-before-sync` and `backup-after-sync` refer to older sync checkpoints. Keep them if you want those versions. For the greeting baseline, use the explicit commit below, even if newer documentation has since been committed.

### Inspect first

```bash
git status --short --branch
git show --no-patch --oneline c5af778
git branch -vv
git tag --list 'ui-*'
git remote -v
```

A clean status shows the branch line and no changed paths. A tag or branch preserves committed history only. For unfinished work, see [parking edits](#parking-edits). Check whether your fork already has the tag if you share it with others.

```bash
git ls-remote --tags origin refs/tags/ui-v1.0
```

If the name is unused, create the annotated tag and verify its target.

```bash
git tag -a ui-v1.0 c5af778 -m "ELXIE UI before the redesign"
git rev-parse 'ui-v1.0^{commit}'
```

The output should match the full reference hash above. If the tag already exists, verify it instead of recreating it. Choose a different name if it points elsewhere. To back up the tag on your GitHub fork, verify the remote URL before running the following command.

```bash
git push origin refs/tags/ui-v1.0
```

### Start the redesign

With your changes saved, branch from the current `UI_prototype` tip. This keeps any newer fixes and documentation while the tag stays at the chosen visual baseline.

```bash
git switch UI_prototype
git switch -c ui-redesign
git status --short --branch
```

Run `git switch ui-redesign` on later visits. The `-c` flag is for creation only. If you specifically need an experiment starting at the exact old snapshot, use a separate branch such as `git switch -c experiment-original ui-v1.0`.

## 2. Make focused commits

The **working tree** contains your files on disk. The **index** holds the next commit’s staged changes. **HEAD** identifies the current commit. A normal commit records everything staged, even files staged earlier.

| Command | What it shows |
| --- | --- |
| `git status --short` | Staged changes in column one, unstaged changes in column two, untracked paths marked `??` |
| `git diff` | Unstaged edits to tracked files |
| `git diff --cached` | Exactly what the next ordinary commit will record |
| `git diff HEAD` | Staged and unstaged changes to tracked files together |

### Example — redesign the bottom navigation

After editing the component and its shared stylesheet, stage only the changes for navigation.

```bash
git add -- components/BottomNav.tsx
git add -p -- app/mobile-shell.css
git diff --cached --stat
git diff --cached
git diff --cached --check
git commit -m "feat(nav): redesign bottom navigation"
git status --short
```

In patch mode, `y` selects the displayed group of lines, `n` skips it, `s` splits it when possible and `q` ends the session. Stage new files explicitly. To unstage a file while keeping the edits on disk, run `git restore --staged -- app/mobile-shell.css`.

Keep a component’s styling, dedicated assets and related tests together. Separate purely visual edits from login, Bluetooth, routing and progress changes. When a stylesheet affects several screens, prefer a component CSS module for new local styles. Record the reason and checks in [today’s developer log](../logs/) and update [UI history](../logs/UI_updations.md) for visible changes.

### Parking edits

For a short interruption, save tracked and untracked changes locally. Review untracked files first so you do not store sensitive data in Git.

```bash
git stash push -u -m "WIP before comparing Adventure"
git stash list
git stash show --stat --include-untracked 'stash@{0}'
```

Check that Git actually created the entry. Ignored files are excluded. Stashes stay in this clone. To resume, return to the original branch and identify the right entry by its message.

```bash
git stash apply --index 'stash@{0}'
git status
```

Applying keeps the stash available if conflicts occur. Drop it with `git stash drop 'stash@{0}'` only after confirming the entry and verifying the restored work. Applying an old stash can reintroduce a design you just removed. Inspect its paths first.

## 3. Compare versions

These commands leave your working files alone.

```bash
git diff --stat ui-v1.0 HEAD
git diff ui-v1.0 HEAD -- app/adventure/
git diff ui-v1.0 -- app/adventure/trail.module.css
git show ui-v1.0:app/adventure/page.tsx
git log --oneline --follow -- components/BottomNav.tsx
```

The two-revision diff compares commits. Omitting HEAD compares the baseline with the current working files. To find renamed files, use `git diff --name-status --find-renames ui-v1.0 HEAD`. Git restores by path, so check both names before restoring after a move.

### ELXIE component map

These are the paths at the baseline. Inspect dependencies before copying a complete component.

| Element | Start with | Also inspect |
| --- | --- | --- |
| Home | `components/HomeDashboard.tsx` | `components/ProfileHome.tsx`, `app/core-screens.css` |
| Navigation | `components/BottomNav.tsx` | `app/mobile-shell.css`, `components/AppChrome.tsx` |
| Adventure trail | `app/adventure/page.tsx`, `app/adventure/trail.module.css` | `data/adventures.ts`, `components/adventure/`, `public/brand/` |
| Journal | `app/journal/page.tsx` | Stamp styles in `components/adventure/Preview.module.css` also affect shared previews |
| Programs | `app/programs/page.tsx` | Editor return behavior in `components/games/ElxieBlocksFrame.tsx` |
| Login greeting | `components/LoginGreeting.module.css`, `components/LoginGreeting.tsx` | `public/brand/elxie-wave.svg`, session timing and Bluetooth dialog precedence |
| DEV panel | `components/DeveloperControls.tsx`, `components/DeveloperControls.module.css` | `components/DeveloperSlots.tsx`, `lib/ui/developerControls.ts` |
| Global design | `app/elxie-design.css` | Every themed screen. Review [design tokens](UI_DESIGN_SYSTEM.md) first. |

## 4. Restore selectively

**Start with a clean working tree and index.** Restoring paths can overwrite uncommitted edits. For a large experiment, save your work and create a local pointer with `git branch before-trail-restore`. This protects the current commit. Choose a fresh name if that branch exists.

### Example — bring back the original Adventure trail

First compare the two files. If you only want the old colors, skip to the patch example below.

```bash
git status --short --branch
git diff ui-v1.0 HEAD -- app/adventure/page.tsx app/adventure/trail.module.css
```

Copy the two baseline files into your working tree. The index stays unchanged, so you can review the proposed restoration before committing.

```bash
git restore --source=ui-v1.0 --worktree -- app/adventure/page.tsx app/adventure/trail.module.css
git diff --stat
git diff -- app/adventure/
git status --short
```

Home and Journal should be untouched. Check newer mission links, data types and shared components before accepting the old page. A directory-wide restore can also remove tracked files added since the baseline. Naming individual files limits that risk.

**To cancel this trial before staging**, provided you began clean and have made no other edits to these files, copy them back from HEAD.

```bash
git restore --source=HEAD --worktree -- app/adventure/page.tsx app/adventure/trail.module.css
```

**To keep the trial instead**, run the [verification checklist](#verification-checklist), then stage and commit it.

```bash
git add -- app/adventure/page.tsx app/adventure/trail.module.css
git diff --cached --check
git diff --cached --stat
git commit -m "style(adventure): restore the original trail layout"
```

### Example — restore only the old colors

```bash
git restore -p --source=ui-v1.0 -- app/adventure/trail.module.css
git diff -- app/adventure/trail.module.css
```

Select just the palette changes. If layout and colors share one inseparable patch, skip it and copy the desired declarations manually from `git show ui-v1.0:app/adventure/trail.module.css`. This technique also works for a shared file such as `app/core-screens.css`.

### Example — restore the greeting wave and keep newer login fixes

```bash
git diff ui-v1.0 HEAD -- components/LoginGreeting.module.css
git restore -p --source=ui-v1.0 -- components/LoginGreeting.module.css
```

Keep the wave and wrist styles consistent. Leave session and connection code alone. Use the DEV panel to preview normal and half speed, then check an actual login separately.

## 5. Recover from mistakes

| Situation | Action |
| --- | --- |
| Staged the wrong file | `git restore --staged -- path/to/file` keeps your working edits. |
| Want the previous committed file, including edits made after the baseline | With a clean index for that path, `git restore --source=HEAD --worktree -- path/to/file` discards its unstaged changes. |
| Want to undo one focused commit on a shared branch | Use `git revert` to create an inverse commit. Later edits may conflict. |
| Lost a local commit after moving a branch or rebasing | Find its hash in `git reflog` and give it a rescue branch. |
| Overwrote work that was never committed or stashed | Check IDE local history or filesystem backups. Git may have no copy. |

For a committed redesign, first locate the change and verify what it contains. Replace `COMMIT_HASH` with the actual hash before running these commands.

```bash
git log --oneline -- app/adventure/
git show --stat COMMIT_HASH
git revert COMMIT_HASH
```

A revert reverses every file in that commit. If it mixes several features, use a selective restore instead. For a revert conflict, inspect `git status`, resolve the affected files, stage them and run `git revert --continue`. Use `git revert --abort` to cancel the in-progress revert.

These commands preserve a lost commit on a rescue branch while leaving your current branch in place.

```bash
git reflog --date=local
git branch rescue-ui COMMIT_HASH
git show --stat rescue-ui
```

Avoid `git reset --hard`, `git clean -fd` and force pushes for component restoration. They can discard unrelated changes, delete untracked files or overwrite remote history.

## 6. Use a second worktree

A worktree lets you open the original UI in a second directory while continuing edits here. Both directories share Git history. Each has its own working files, index, dependencies and local environment configuration.

```bash
git worktree list
git worktree add --detach ../elxie-ui-baseline ui-v1.0
```

In one terminal, run the redesign from this repository.

```bash
npm run dev -- --port 3000
```

In another terminal, starting at this repository’s root, prepare the reference checkout with isolated test credentials as described in the [testing guide](../testing-and-release/TESTING_GUIDE.md).

```bash
cd ../elxie-ui-baseline
npm ci
npm run dev -- --port 3001
```

Compare the same page at the same viewport on ports 3000 and 3001. Use separate browser profiles for login tests. Keep credentials out of Git. To keep edits made in the detached checkout, create a branch there before committing them.

Stop the reference server when finished. From the original repository, check the reference directory for edits, generated icons and local-only configuration. Save anything you need before removing that directory.

```bash
git -C ../elxie-ui-baseline status --short
git worktree remove ../elxie-ui-baseline
```

## 7. Sync and review

To see what changed on the fork while you worked, fetch and compare first. The remote named `origin` is the fork in this checkout. If the original repository has changed, sync the fork or identify the correct upstream remote and branch before integrating.

```bash
git switch ui-redesign
git fetch origin
git log --left-right --oneline HEAD...origin/UI_prototype
git diff --stat origin/UI_prototype...HEAD
```

In the log, `<` marks commits unique to your branch and `>` marks commits unique to the remote branch. The three-dot diff summarizes your changes since the common ancestor. With a clean working tree, merge incoming changes if needed.

```bash
git merge origin/UI_prototype
```

For conflicts, inspect `git status`, reconcile both versions, stage only the resolved files and run `git merge --continue`. To abandon an in-progress merge, use `git merge --abort`. If you used rebase instead, use `git rebase --continue` or `git rebase --abort` for that operation.

### Verification checklist

- [ ] Inspect `git status --short`, `git diff` and `git diff --cached`. Confirm that only intended files changed.
- [ ] Run `npm test`, `npm run typecheck`, `npm run lint` and `npm run build`. Recheck generated files afterward.
- [ ] Compare the changed screen at narrow and wide widths. Check adjacent pages that share styles, keyboard focus and reduced motion.
- [ ] If login, connection or robot controls changed, follow the [testing guide](../testing-and-release/TESTING_GUIDE.md) and [release checklist](../testing-and-release/RELEASE_READINESS.md). Record untested areas.
- [ ] Record the component, baseline, reason, commit and verification in the daily log. Never include credentials.

When ready to share the branch, run `git push -u origin ui-redesign`. Open a pull request targeting `UI_prototype` on the intended repository. Check the repository owner and base branch in GitHub before submitting.

After review and integration, tag a verified milestone with a new name, such as `ui-v1.1`. Keep `ui-v1.0` available so you can always return to the original design.
