const fs = require("fs");

const MAX_COMMENTS = 20;
const SEVERITY_LABELS = {
  high: "High",
  medium: "Medium",
  low: "Low",
};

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

function sanitizeFinding(finding) {
  if (!finding || typeof finding !== "object") {
    return null;
  }

  const severity = String(finding.severity || "").toLowerCase();
  const path = String(finding.path || "").trim();
  const title = String(finding.title || "").trim();
  const body = String(finding.body || "").trim();
  const line = Number(finding.line);

  if (!SEVERITY_LABELS[severity] || !path || !title || !body || !Number.isInteger(line) || line < 1) {
    return null;
  }

  const suggestion =
    typeof finding.suggestion === "string" && finding.suggestion.trim()
      ? finding.suggestion.trimEnd()
      : null;

  return { severity, path, title, body, line, suggestion };
}

function formatComment(finding) {
  const parts = [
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

function findingLocation(finding) {
  return `${finding.path}:${finding.line}`;
}

module.exports = async ({ github, context, core }) => {
  let payload;
  try {
    payload = parseReviewPayload();
  } catch (error) {
    core.warning(`Codex returned unparseable review JSON: ${error.message}`);
    await github.rest.issues.createComment({
      owner: context.repo.owner,
      repo: context.repo.repo,
      issue_number: context.payload.pull_request.number,
      body: "Codex review completed, but the structured review payload could not be parsed.",
    });
    return;
  }

  const lineMap = await loadDiffLineMap({ github, context });
  const sanitizedFindings = payload.findings.map(sanitizeFinding).filter(Boolean);
  const anchorableFindings = [];
  const unanchoredFindings = [];

  for (const finding of sanitizedFindings) {
    const validLines = lineMap.get(finding.path);
    if (validLines && validLines.has(finding.line)) {
      anchorableFindings.push(finding);
    } else {
      unanchoredFindings.push(finding);
    }
  }

  const findings = anchorableFindings.slice(0, MAX_COMMENTS);
  const pullNumber = context.payload.pull_request.number;

  const bodyParts = ["Codex review completed."];
  if (payload.summary.trim()) {
    bodyParts.push(payload.summary.trim());
  }
  if (!findings.length) {
    bodyParts.push("No inline findings were produced.");
  }
  if (unanchoredFindings.length) {
    bodyParts.push(
      [
        "Some findings were not posted inline because their file or line was not anchorable in the PR diff:",
        ...unanchoredFindings.map((finding) => `- ${findingLocation(finding)} - ${finding.title}`),
      ].join("\n")
    );
  }

  const comments = findings.map((finding) => ({
    path: finding.path,
    line: finding.line,
    side: "RIGHT",
    body: formatComment(finding),
  }));

  try {
    await github.rest.pulls.createReview({
      owner: context.repo.owner,
      repo: context.repo.repo,
      pull_number: pullNumber,
      event: "COMMENT",
      body: bodyParts.join("\n\n"),
      comments,
    });
  } catch (error) {
    core.warning(`Inline review failed: ${error.message}`);

    const fallbackBody = [
      bodyParts.join("\n\n"),
      ...findings.map((finding) => {
        const location = `${finding.path}:${finding.line}`;
        return `- **${SEVERITY_LABELS[finding.severity]}** ${location} - ${finding.title}\n\n${finding.body}`;
      }),
    ].join("\n\n");

    await github.rest.issues.createComment({
      owner: context.repo.owner,
      repo: context.repo.repo,
      issue_number: pullNumber,
      body: fallbackBody,
    });
  }
};
