# Codex PR Review Instructions

These instructions define the repository review policy for `openai/codex-action`.

## Scope

- Review only the pull request diff.
- Do not comment on unchanged code unless the changed code directly exposes or worsens the issue.
- Prefer high-signal findings over exhaustive commentary.
- Do not post praise, summaries of what changed, or generic style preferences as findings.
- Do not speculate about behavior that cannot be inferred from the code, tests, or workflow files.

## Severity

- `high`: likely correctness bug, data loss, security issue, broken build, broken runtime behavior, or a regression that blocks normal use.
- `medium`: meaningful maintainability, validation, edge-case, observability, or test gap that can hide a real defect.
- `low`: minor but actionable issue with clear value. Avoid low-severity comments unless the fix is concrete.

## Java Review Policy

- Check CRUD semantics for create, read, update, delete consistency.
- Check validation before mutation, especially null, blank, duplicate, and malformed values.
- Check invariants are preserved across both create and update paths.
- Check methods that delete or update multiple records for accidental broad matches.
- Check exceptions are controlled and intentional, not accidental `NullPointerException` or state leakage.
- Check tests cover changed public behavior and important edge cases.

## Inline Comment Policy

- Put each distinct issue in a separate finding.
- Anchor each finding to a line on the PR head side that appears in the diff.
- Use repository-relative paths.
- Include concise impact in the finding body.
- Include a GitHub suggestion only when the replacement is exact, minimal, and safe.
- Do not include suggestions for multi-file changes, uncertain fixes, or broad refactors.

## Output Contract

- Return JSON matching `.github/codex/review-schema.json`.
- Use `summary` for a short review overview only.
- Use `findings: []` when there are no actionable findings.
