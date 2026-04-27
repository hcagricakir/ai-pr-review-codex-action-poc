# Repository Instructions

## Project

This is a dependency-free Java CRUD sample used to test GitHub Actions and Codex PR review automation.

## Commands

- Run tests with `./scripts/test.sh`.
- Run the sample app with `./scripts/run.sh`.
- Validate the Codex review script with `node --check .github/scripts/post-codex-review.js`.

## Review Automation

- Codex PR review behavior is configured in `.github/workflows/codex-pr-review.yml`.
- Review policy is versioned in `.github/codex/review-instructions.md`.
- Runtime limits are configured in `.github/codex/review-config.json`.
- Structured review output must match `.github/codex/review-schema.json`.
- Keep review findings actionable, diff-scoped, and suitable for GitHub inline review comments.
