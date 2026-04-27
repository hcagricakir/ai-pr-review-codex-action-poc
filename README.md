# AI PR Review Codex Action PoC

Spring Boot CRUD application used to exercise reusable GitHub Actions and Codex PR review.

## Requirements

- JDK 21 or newer
- Maven 3.9 or newer

## Run

```sh
mvn spring-boot:run
```

## Test

```sh
mvn test
```

## GitHub Actions

- `CI` runs Maven tests.
- `Codex PR Review` calls `hcagricakir/ai-pr-review-codex-workflows/.github/workflows/codex-pr-review.yaml@main`.
- Repo-specific Codex review rules live in `.codex/repo-rules.md`.
