# Codex Review Automation

This directory contains the production review policy and runtime contract for the Codex PR review workflow.

## Files

- `review-instructions.md`: human-owned review policy that Codex must follow.
- `review-schema.json`: structured output contract for Codex findings.
- `review-config.json`: operational limits and posting behavior for GitHub review comments.

## Operational Controls

- The workflow runs only on non-draft pull requests from this repository, so repository secrets are not exposed to forked PRs.
- The workflow uses minimal permissions: read repository contents, write pull request reviews, and write fallback issue comments.
- `concurrency` cancels stale review runs when a new commit is pushed to the same PR.
- `timeout-minutes` bounds action runtime.
- Review comment deduplication uses hidden fingerprints in inline comments to avoid reposting the same finding on later pushes.
- Raw Codex JSON output is uploaded as a short-lived artifact for debugging.

## Recommended Repository Settings

- Protect `main`.
- Require `Java CI` before merge.
- Require at least one human approval for production repositories.
- Restrict who can update workflow files under `.github/workflows`.
- Keep `OPENAI_API_KEY` as a repository or organization secret with the narrowest practical access.
- Review Dependabot PRs for GitHub Actions updates before merging.

## Tuning

Edit `review-config.json` for operational behavior:

- `maxInlineComments`: maximum inline comments per run.
- `maxBodyCharacters`: maximum finding body length.
- `maxSuggestionCharacters`: maximum GitHub suggestion block length.
- `dedupe`: skip findings already posted by this workflow.
- `failOnPostError`: fail the workflow when GitHub review posting fails.
- `postUnanchoredFindings`: post fallback issue comments when inline review creation fails.

Edit `review-instructions.md` for reviewer behavior:

- severity definitions,
- Java-specific review priorities,
- inline comment policy,
- suggestion policy.
