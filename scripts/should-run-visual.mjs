import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const CONTENT_ONLY_PATTERNS = [
  /^src\/content\/blog\/.+\.md$/,
  /^src\/data\/notes\/.+\.md$/,
  /^public\/(blog|notes|images)\//,
  /^docs\//,
  /^(README|AGENTS)\.md$/,
  /^\.baidu-push-cache\.json$/,
];

const GITHUB_COMPARE_FILE_CAP = 300;

/**
 * Pure Markdown content, content media, docs, and the Baidu push ledger do not alter site JS/CSS/layout.
 * MDX files ARE treated as visual-impacting because they can import and render interactive components.
 */
export function isContentOnlyFile(filePath) {
  const normalized = String(filePath ?? "").replace(/^\.\//, "");
  if (!normalized) return false;
  return CONTENT_ONLY_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function shouldRunVisual(changedFiles) {
  if (!Array.isArray(changedFiles) || changedFiles.length === 0) {
    return true;
  }
  return changedFiles.some((file) => !isContentOnlyFile(file));
}

async function fetchGitHubJson(url, token) {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "astro-orbit-ci",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`GitHub API HTTP ${response.status}`);
  return response.json();
}

async function listChangedFilesFromGitHubApi({ eventName, repo, before, sha, prNumber, token }) {
  if (!repo) return null;
  if (eventName === "push") {
    if (!before || /^0+$/.test(before) || !sha) return null;
    const data = await fetchGitHubJson(
      `https://api.github.com/repos/${repo}/compare/${encodeURIComponent(before)}...${encodeURIComponent(sha)}`,
      token,
    );
    const files = Array.isArray(data.files) ? data.files.map((f) => f.filename).filter(Boolean) : [];
    // GitHub compare API truncates file lists at 300 entries; fail open if at cap.
    if (files.length === 0 || files.length >= GITHUB_COMPARE_FILE_CAP) return null;
    return files;
  }

  if (eventName === "pull_request" && prNumber) {
    const files = [];
    for (let page = 1; page <= 3; page += 1) {
      const batch = await fetchGitHubJson(
        `https://api.github.com/repos/${repo}/pulls/${encodeURIComponent(prNumber)}/files?per_page=100&page=${page}`,
        token,
      );
      if (!Array.isArray(batch)) return null;
      for (const item of batch) {
        if (item?.filename) files.push(item.filename);
      }
      if (batch.length < 100) return files;
    }
    return null; // >= 300 changed files in PR -> fail open
  }

  return null;
}

function listChangedFilesFromLocalGit(before, sha) {
  if (!before || /^0+$/.test(before) || !sha) return null;
  const output = execFileSync("git", ["diff", "--name-only", before, sha], { encoding: "utf8" });
  return output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export async function resolveDecision(env = process.env) {
  const eventName = env.GITHUB_EVENT_NAME || "";
  if (eventName !== "push" && eventName !== "pull_request") {
    return { runVisual: true, reason: `event:${eventName || "unknown"}` };
  }

  let files = null;
  try {
    if (env.GITHUB_REPOSITORY) {
      files = await listChangedFilesFromGitHubApi({
        eventName,
        repo: env.GITHUB_REPOSITORY,
        before: env.GITHUB_BEFORE || "",
        sha: env.GITHUB_SHA || "",
        prNumber: env.GITHUB_PR_NUMBER || "",
        token: env.GITHUB_TOKEN || "",
      });
    } else if (eventName === "push") {
      files = listChangedFilesFromLocalGit(env.GITHUB_BEFORE || "", env.GITHUB_SHA || "");
    }
  } catch (error) {
    return { runVisual: true, reason: `diff-lookup-failed:${error instanceof Error ? error.message : String(error)}` };
  }

  if (!files || files.length === 0) {
    return { runVisual: true, reason: "unable-to-narrow-scope" };
  }

  const runVisual = shouldRunVisual(files);
  return {
    runVisual,
    reason: runVisual ? `ui-code-or-mdx-change:${files.length}-files` : `content-only:${files.length}-files`,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const { runVisual, reason } = await resolveDecision();
  console.log(`[ci-visual-filter] run_visual=${runVisual} (${reason})`);
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `run_visual=${runVisual}\n`);
  }
}
