# Repository Instructions

## Project

This is a Spring Boot CRUD sample used to test reusable GitHub Actions and Codex PR review automation.

## Commands

- Run tests with `mvn test`.
- Run the sample app with `mvn spring-boot:run`.

## Review Automation

- Codex PR review behavior is provided by `hcagricakir/ai-pr-review-codex-workflows`.
- This repository only keeps repo-specific review rules in `.codex/repo-rules.md`.
- Keep repo-specific rules additive; they must not weaken global rules from the reusable workflow repository.
