// Read public Markdown as data only. Never open candidate URLs or contact publishers.
import http from "node:http";
import { readFileSync } from "node:fs";
import { parseTracker } from "./link-review.mjs";

const sources = [
  ["flaqai/backlink_skills", "Free-backlink-list.md", /^\|\s*\d+\s*\|.*?\]\(<(https?:\/\/[^>]+)>\)/],
  ["alvinunreal/awesome-submitlist", "README.md", /^- <a href="(https?:\/\/[^"]+)"/],
];
const tracked = new Set(parseTracker(readFileSync("data/link-outreach-tracker.csv", "utf8"))
  .map(row => new URL(row.research_url).hostname.replace(/^www\./, "")));
const candidates = new Map();
const counts = {};
const files = process.argv.slice(2);
if (!files.length && (process.env.HTTPS_PROXY || process.env.https_proxy)) http.setGlobalProxyFromEnv?.();
if (files.length && files.length !== sources.length) throw Error("Supply both Markdown files or neither");
for (const [index, [repo, file, pattern]] of sources.entries()) {
  const response = files.length ? null : await fetch(`https://raw.githubusercontent.com/${repo}/HEAD/${file}`, {signal: AbortSignal.timeout(20000)});
  if (response && !response.ok) throw Error(`${repo}: HTTP ${response.status}`);
  const markdown = response ? await response.text() : readFileSync(files[index], "utf8");
  counts[repo] = 0;
  for (const line of markdown.split("\n")) {
    const href = line.match(pattern)?.[1];
    if (!href || !URL.canParse(href)) continue;
    const url = new URL(href);
    if (url.username || url.password) continue;
    counts[repo]++;
    const host = url.hostname.replace(/^www\./, "");
    const key = host === "reddit.com" ? host + url.pathname.toLowerCase().replace(/\/$/, "") : host;
    if (!candidates.has(key)) candidates.set(key, new Set());
    candidates.get(key).add(repo);
  }
  if (!counts[repo]) throw Error(`No entries parsed from ${repo}. Check source format.`);
}
const matches = [];
for (const [key, sources] of candidates) {
  const host = key.split("/")[0];
  const topical = /personalfinance|mortgage|paycheck|financialliteracy|taxhelp|debtfree|studentloans|budgeting|salary|calculators/.test(key);
  if (!topical && !["news.ycombinator.com", "dev.to", "producthunt.com"].includes(host)) continue;
  const status = tracked.has(host) ? "already tracked" : host === "reddit.com" ? "research only, verify community rules" : "check fit and fees";
  matches.push({key, status, sources: [...sources]});
}
console.log(JSON.stringify({counts, distinctKeys: candidates.size, matches}, null, 2));
