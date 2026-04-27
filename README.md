# Java CRUD App

Small dependency-free Java CRUD application used to exercise GitHub Actions and Codex PR review.

## Requirements

- JDK 21 or newer

## Run

```sh
./scripts/run.sh
```

## Test

```sh
./scripts/test.sh
```

## GitHub Actions

- `Java CI` compiles the application and runs the lightweight test suite.
- `Codex PR Review` runs `openai/codex-action@v1` on pull requests using `OPENAI_API_KEY`, `model: gpt-5.3-codex`, and `effort: medium`, then posts Codex findings as GitHub native inline review comments.
- Codex review policy is versioned in `.github/codex/review-instructions.md`; edit that file to tune severity, scope, inline-comment behavior, and suggestion rules without changing the workflow.
- Codex review runtime controls live in `.github/codex/review-config.json`, and operational notes are documented in `.github/codex/README.md`.
