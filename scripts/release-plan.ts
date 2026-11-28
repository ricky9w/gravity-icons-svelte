/**
 * Decides the version of the next release from git. The last release is the highest `vX.Y.Z` tag on the
 * current commit's history; the version of @gravity-ui/icons it shipped is read from that tag's
 * package-lock.json. A change of that version since the last release raises this package's version by the
 * same level; a level asked for by hand (a change of the generator, say) is taken when it is higher.
 *
 * `node scripts/release-plan.ts [patch|minor|major]` prints `version=` and `upstream=` lines for
 * $GITHUB_OUTPUT. `version` is empty when there is nothing to release.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const LEVELS = ["patch", "minor", "major"] as const;
export type Level = (typeof LEVELS)[number];

/** The version of the first release, when no release tag exists yet. */
export const FIRST = "1.0.0";

function parse(version: string): [number, number, number] {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match) throw new Error(`not a release version: ${version}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function compare(a: string, b: string): number {
  const [x, y] = [parse(a), parse(b)];
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
}

/** The level of the change from one version to another, or undefined when they are equal. */
export function levelOf(from: string, to: string): Level | undefined {
  if (compare(to, from) < 0) throw new Error(`${to} is older than ${from}`);
  const [a, b] = [parse(from), parse(to)];
  if (a[0] !== b[0]) return "major";
  if (a[1] !== b[1]) return "minor";
  if (a[2] !== b[2]) return "patch";
  return undefined;
}

export function bump(version: string, level: Level): string {
  const [major, minor, patch] = parse(version);
  if (level === "major") return `${major + 1}.0.0`;
  if (level === "minor") return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

export interface Release {
  version: string;
  /** The version of @gravity-ui/icons the release was generated from. */
  upstream: string;
}

/** The next version, or undefined when neither upstream nor the request calls for a release. */
export function nextVersion(last: Release | undefined, upstream: string, requested?: Level): string | undefined {
  if (!last) return FIRST;
  const levels = [levelOf(last.upstream, upstream), requested].filter((level) => level !== undefined);
  if (!levels.length) return undefined;
  const level = LEVELS[Math.max(...levels.map((level) => LEVELS.indexOf(level)))]!;
  return bump(last.version, level);
}

/** The version of @gravity-ui/icons recorded in a package-lock.json. */
export function upstreamIn(lockfile: string): string {
  const version = JSON.parse(lockfile).packages?.["node_modules/@gravity-ui/icons"]?.version;
  if (typeof version !== "string") throw new Error("package-lock.json has no @gravity-ui/icons");
  return version;
}

function git(...args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

/** The highest release tag on the current commit's history. */
function lastRelease(): Release | undefined {
  const tags = git("tag", "--merged", "HEAD", "--list", "v*")
    .split("\n")
    .filter((tag) => /^v\d+\.\d+\.\d+$/.test(tag))
    .sort((a, b) => compare(b.slice(1), a.slice(1)));
  const tag = tags[0];
  return tag ? { version: tag.slice(1), upstream: upstreamIn(git("show", `${tag}:package-lock.json`)) } : undefined;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const requested = process.argv[2] || undefined;
  if (requested !== undefined && !LEVELS.includes(requested as Level)) throw new Error(`unknown level: ${requested}`);
  const upstream = upstreamIn(readFileSync("package-lock.json", "utf8"));
  const version = nextVersion(lastRelease(), upstream, requested as Level | undefined) ?? "";
  console.log(`version=${version}`);
  console.log(`upstream=${upstream}`);
}
