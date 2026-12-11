## Kind: design

# PR #6 is superseded by what `develop` already ships

**Feedback:** none outstanding (no review, no threads, no checks). The PR is `DIRTY`: `package-lock.json` conflicts with `develop`.

**Why it cannot be actioned:** `develop` (41fbb19, #11) already pins `express` 5.3.0 and `qs` 6.17.2, both newer than this PR's 5.2.1 and 6.14.2. Comparing the two lockfiles, no package in the PR is newer than `develop`'s. Resolving the conflict correctly means taking `develop`'s lockfile, which leaves the PR with an empty diff. I pushed nothing.

**Recommendation:** close the PR as superseded by #11. If it should stay open, say what it should add.
