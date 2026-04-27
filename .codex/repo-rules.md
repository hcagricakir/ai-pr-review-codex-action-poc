# Caller Repository Codex Rules

- Use clear, intention-revealing names for classes, methods, variables, and tests.
- Keep controller, service, repository, DTO, and entity responsibilities separate.
- Do not use field injection. Constructor injection is mandatory.
- Avoid N+1 query patterns and unbounded data loading.
- Use meaningful method names; avoid vague names such as `doStuff`, `handle`, or `process` without domain context.
- Validate API inputs before calling the service layer.
- Keep duplicate business logic out of controllers.
- Return DTOs from controllers instead of exposing JPA entities.
