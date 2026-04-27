const fs = require("fs");
const crypto = require("crypto");
const path = require("path");

const DEFAULT_CONFIG = {
  maxInlineComments: 20,
  maxBodyCharacters: 1600,
  maxSuggestionCharacters: 2000,
  dedupe: true,
  failOnPostError: true,
  postUnanchoredFindings: true,
};
const REVIEW_MARKER = "<!-- codex-review-bot -->";
const FINGERPRINT_PREFIX = "<!-- codex-review-fingerprint:";
const SEVERITY_LABELS = {
  high: "High",
  medium: "Medium",
  low: "Low",
};
const SEVERITY_RANK = {
  high: 0,
  medium: 1,
  low: 2,
};

function loadConfig() {
  const filePath = process.env.CODEX_REVIEW_CONFIG || ".github/codex/review-config.json";
  if (!fs.existsSync(filePath)) {
    return DEFAULT_CONFIG;
  }

  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return {
      ...DEFAULT_CONFIG,
      ...parsed,
    };
  } catch (error) {
    throw new Error(`Invalid review config at ${filePath}: ${error.message}`);
  }
}

function readReviewPayload() {
  const filePath = process.env.CODEX_REVIEW_FILE;
  if (filePath && fs.existsSync(filePath)) {
    return fs.readFileSync(filePath, "utf8").trim();
  }

  return String(process.env.CODEX_REVIEW_PAYLOAD || "").trim();
}

function parseReviewPayload() {
  const raw = readReviewPayload();
  if (!raw) {
    return { summary: "", findings: [] };
  }

  const parsed = JSON.parse(stripJsonFence(raw));
  if (Array.isArray(parsed)) {
    return { summary: "", findings: parsed };
  }

  return {
    summary: typeof parsed.summary === "string" ? parsed.summary : "",
    findings: Array.isArray(parsed.findings) ? parsed.findings : [],
  };
}

function stripJsonFence(raw) {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/);
  return fenced ? fenced[1].trim() : trimmed;
}

function sanitizePath(rawPath) {
  const normalized = path.posix.normalize(String(rawPath || "").trim().replace(/\\/g, "/"));
  if (
    !normalized ||
    normalized === "." ||
    normalized.startsWith("../") ||
    normalized.startsWith("/") ||
    normalized.includes("/../") ||
    normalized.startsWith(".git/")
  ) {
    return "";
  }

  return normalized;
}

function truncate(value, maxCharacters) {
  const text = String(value || "").trim();
  if (text.length <= maxCharacters) {
    return text;
  }

  return `${text.slice(0, Math.max(0, maxCharacters - 24)).trimEnd()}\n\n[truncated]`;
}

function sanitizeFinding(finding, config) {
  if (!finding || typeof finding !== "object") {
    return null;
  }

  const severity = String(finding.severity || "").toLowerCase();
  const findingPath = sanitizePath(finding.path);
  const title = truncate(finding.title, 140);
  const body = truncate(finding.body, Number(config.maxBodyCharacters));
  const line = Number(finding.line);

  if (!SEVERITY_LABELS[severity] || !findingPath || !title || !body || !Number.isInteger(line) || line < 1) {
    return null;
  }

  const suggestion =
    typeof finding.suggestion === "string" && finding.suggestion.trim()
      ? truncate(finding.suggestion, Number(config.maxSuggestionCharacters))
      : null;

  const sanitized = { severity, path: findingPath, title, body, line, suggestion };
  return {
    ...sanitized,
    fingerprint: createFingerprint(sanitized),
  };
}

function createFingerprint(finding) {
  return crypto
    .createHash("sha256")
    .update([finding.severity, finding.path, finding.line, finding.title].join("\0"))
    .digest("hex")
    .slice(0, 16);
}

function fingerprintMarker(finding) {
  return `${FINGERPRINT_PREFIX}${finding.fingerprint} -->`;
}

function formatComment(finding) {
  const parts = [
    REVIEW_MARKER,
    fingerprintMarker(finding),
    `**${SEVERITY_LABELS[finding.severity]}: ${finding.title}**`,
    finding.body,
  ];

  if (finding.suggestion) {
    parts.push(["```suggestion", finding.suggestion, "```"].join("\n"));
  }

  return parts.join("\n\n");
}

function collectRightSideLines(patch) {
  const lines = new Set();
  if (!patch) {
    return lines;
  }

  let rightLine = null;
  for (const patchLine of patch.split("\n")) {
    const hunk = patchLine.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
    if (hunk) {
      rightLine = Number(hunk[1]);
      continue;
    }

    if (rightLine === null || patchLine.startsWith("\\ No newline")) {
      continue;
    }

    if (patchLine.startsWith("+") && !patchLine.startsWith("+++")) {
      lines.add(rightLine);
      rightLine += 1;
    } else if (patchLine.startsWith(" ")) {
      lines.add(rightLine);
      rightLine += 1;
    } else if (patchLine.startsWith("-") && !patchLine.startsWith("---")) {
      continue;
    }
  }

  return lines;
}

async function loadDiffLineMap({ github, context }) {
  const files = await github.paginate(github.rest.pulls.listFiles, {
    owner: context.repo.owner,
    repo: context.repo.repo,
    pull_number: context.payload.pull_request.number,
    per_page: 100,
  });

  return new Map(files.map((file) => [file.filename, collectRightSideLines(file.patch)]));
}

async function loadExistingFingerprints({ github, context }) {
  const comments = await github.paginate(github.rest.pulls.listReviewComments, {
    owner: context.repo.owner,
    repo: context.repo.repo,
    pull_number: context.payload.pull_request.number,
    per_page: 100,
  });

  const fingerprints = new Set();
  for (const comment of comments) {
    const body = String(comment.body || "");
    const matches = body.matchAll(/<!-- codex-review-fingerprint:([a-f0-9]+) -->/g);
    for (const match of matches) {
      fingerprints.add(match[1]);
    }
  }

  return fingerprints;
}

function findingLocation(finding) {
  return `${finding.path}:${finding.line}`;
}

function sortFindings(findings) {
  return [...findings].sort((a, b) => {
    const severity = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
    if (severity !== 0) {
      return severity;
    }
    const pathCompare = a.path.localeCompare(b.path);
    if (pathCompare !== 0) {
      return pathCompare;
    }
    return a.line - b.line;
  });
}

function buildReviewBody({ payload, findings, duplicateFindings, unanchoredFindings, droppedCount }) {
  const bodyParts = [REVIEW_MARKER, "Codex review completed."];
  if (payload.summary.trim()) {
    bodyParts.push(payload.summary.trim());
  }
  if (!findings.length) {
    bodyParts.push("No new inline findings were produced.");
  }
  if (duplicateFindings.length) {
    bodyParts.push(`${duplicateFindings.length} duplicate finding(s) were skipped.`);
  }
  if (droppedCount > 0) {
    bodyParts.push(`${droppedCount} finding(s) were omitted because the inline comment limit was reached.`);
  }
  if (unanchoredFindings.length) {
    bodyParts.push(
      [
        "Some findings were not posted inline because their file or line was not anchorable in the PR diff:",
        ...unanchoredFindings.map((finding) => `- ${findingLocation(finding)} - ${finding.title}`),
      ].join("\n")
    );
  }

  return bodyParts.join("\n\n");
}

async function writeStepSummary({ core, payload, findings, duplicateFindings, unanchoredFindings, droppedCount }) {
  if (!core.summary) {
    return;
  }

  await core.summary
    .addHeading("Codex PR Review")
    .addRaw(`Summary: ${payload.summary.trim() || "No summary provided."}`)
    .addBreak()
    .addRaw(`Inline findings posted: ${findings.length}`)
    .addBreak()
    .addRaw(`Duplicate findings skipped: ${duplicateFindings.length}`)
    .addBreak()
    .addRaw(`Unanchored findings: ${unanchoredFindings.length}`)
    .addBreak()
    .addRaw(`Dropped by limit: ${droppedCount}`)
    .write();
}

async function postFallbackIssueComment({ github, context, body, findings }) {
  const fallbackBody = [
    body,
    ...findings.map((finding) => {
      return `- **${SEVERITY_LABELS[finding.severity]}** ${findingLocation(finding)} - ${finding.title}\n\n${finding.body}`;
    }),
  ].join("\n\n");

  await github.rest.issues.createComment({
    owner: context.repo.owner,
    repo: context.repo.repo,
    issue_number: context.payload.pull_request.number,
    body: fallbackBody,
  });
}

module.exports = async ({ github, context, core }) => {
  const config = loadConfig();
  let payload;
  try {
    payload = parseReviewPayload();
  } catch (error) {
    core.warning(`Codex returned unparseable review JSON: ${error.message}`);
    await postFallbackIssueComment({
      github,
      context,
      body: `${REVIEW_MARKER}\n\nCodex review completed, but the structured review payload could not be parsed.`,
      findings: [],
    });
    return;
  }

  const lineMap = await loadDiffLineMap({ github, context });
  const existingFingerprints = config.dedupe
    ? await loadExistingFingerprints({ github, context })
    : new Set();
  const sanitizedFindings = sortFindings(payload.findings.map((finding) => sanitizeFinding(finding, config)).filter(Boolean));
  const anchorableFindings = [];
  const unanchoredFindings = [];
  const duplicateFindings = [];

  for (const finding of sanitizedFindings) {
    const validLines = lineMap.get(finding.path);
    if (!validLines || !validLines.has(finding.line)) {
      unanchoredFindings.push(finding);
    } else if (existingFingerprints.has(finding.fingerprint)) {
      duplicateFindings.push(finding);
    } else {
      anchorableFindings.push(finding);
    }
  }

  const maxInlineComments = Math.max(0, Number(config.maxInlineComments));
  const findings = anchorableFindings.slice(0, maxInlineComments);
  const droppedCount = Math.max(0, anchorableFindings.length - findings.length);
  const pullNumber = context.payload.pull_request.number;
  const body = buildReviewBody({ payload, findings, duplicateFindings, unanchoredFindings, droppedCount });
  await writeStepSummary({ core, payload, findings, duplicateFindings, unanchoredFindings, droppedCount });

  const comments = findings.map((finding) => ({
    path: finding.path,
    line: finding.line,
    side: "RIGHT",
    body: formatComment(finding),
  }));

  if (!comments.length && !unanchoredFindings.length) {
    core.info("No new Codex review comments to post.");
    return;
  }

  try {
    await github.rest.pulls.createReview({
      owner: context.repo.owner,
      repo: context.repo.repo,
      pull_number: pullNumber,
      event: "COMMENT",
      body,
      comments,
    });
  } catch (error) {
    core.warning(`Inline review failed: ${error.message}`);
    if (config.postUnanchoredFindings) {
      await postFallbackIssueComment({ github, context, body, findings: [...findings, ...unanchoredFindings] });
    }
    if (config.failOnPostError) {
      core.setFailed(`Unable to post Codex review: ${error.message}`);
    }
  }
};
