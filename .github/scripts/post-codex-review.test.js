const assert = require("assert");
const postCodexReview = require("./post-codex-review.js");

function buildContext() {
  return {
    repo: { owner: "owner", repo: "repo" },
    payload: { pull_request: { number: 123 } },
  };
}

function buildCore() {
  return {
    info() {},
    warning() {},
    setFailed(message) {
      throw new Error(message);
    },
    summary: {
      addHeading() {
        return this;
      },
      addRaw() {
        return this;
      },
      addBreak() {
        return this;
      },
      async write() {},
    },
  };
}

function buildGithub({ existingComments = [] } = {}) {
  const calls = [];
  const patch = [
    "@@ -38,7 +38,7 @@ public final class UserService {",
    "         validateName(name);",
    "         validateEmail(email);",
    "         ensureEmailAvailable(email, Optional.of(id));",
    " ",
    "-        User updated = new User(id, name.trim(), email.trim().toLowerCase());",
    "+        User updated = new User(id, name.trim(), email);",
    "         users.put(id, updated);",
  ].join("\n");

  return {
    calls,
    paginate: async (fn) => {
      if (fn.name === "listFiles") {
        return [{ filename: "src/main/java/com/example/crud/UserService.java", patch }];
      }
      return existingComments;
    },
    rest: {
      pulls: {
        listFiles: function listFiles() {},
        listReviewComments: function listReviewComments() {},
        createReview: async (args) => calls.push({ type: "review", args }),
      },
      issues: {
        createComment: async (args) => calls.push({ type: "issue-comment", args }),
      },
    },
  };
}

async function postsInlineReviewComment() {
  process.env.CODEX_REVIEW_CONFIG = ".github/codex/review-config.json";
  process.env.CODEX_REVIEW_PAYLOAD = JSON.stringify({
    summary: "Found a regression.",
    findings: [
      {
        severity: "high",
        title: "Normalize email on update",
        path: "src/main/java/com/example/crud/UserService.java",
        line: 41,
        body: "Update stores the raw email and bypasses duplicate checks.",
        suggestion: "        User updated = new User(id, name.trim(), email.trim().toLowerCase());",
      },
    ],
  });

  const github = buildGithub();
  await postCodexReview({ github, context: buildContext(), core: buildCore() });

  assert.strictEqual(github.calls.length, 1);
  assert.strictEqual(github.calls[0].type, "review");
  assert.strictEqual(github.calls[0].args.comments.length, 1);
  assert.match(github.calls[0].args.comments[0].body, /codex-review-fingerprint/);
  assert.match(github.calls[0].args.comments[0].body, /```suggestion/);
}

async function skipsDuplicateInlineComment() {
  const existingBody = "<!-- codex-review-fingerprint:9f4fb75163499768 -->";
  const github = buildGithub({ existingComments: [{ body: existingBody }] });

  await postCodexReview({ github, context: buildContext(), core: buildCore() });

  assert.strictEqual(github.calls.length, 0);
}

async function main() {
  await postsInlineReviewComment();
  await skipsDuplicateInlineComment();
  console.log("post-codex-review tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
