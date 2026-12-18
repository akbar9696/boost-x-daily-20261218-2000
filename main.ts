// Fresco Falconer Crow — a tiny gatekeeper for this entry's POSTS.json.
// It refuses anything the bounty would refuse: more than four links,
// links scattered across several X handles, the house handle itself,
// or the same status named twice. No packages, no network calls.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const LINK_SHAPE = /^https:\/\/x\.com\/([A-Za-z0-9_]{1,15})\/status\/([0-9]+)\/?$/;
const HOUSE = "makefunai";
const CAP = 4;

interface Entry {
  handle: string;
  digits: string;
  href: string;
}

function readEntries(sourceDir: string): Entry[] {
  const parsed: unknown = JSON.parse(readFileSync(join(sourceDir, "POSTS.json"), "utf8"));
  const list = (parsed as { posts?: unknown }).posts;
  if (!Array.isArray(list)) throw new Error("POSTS.json must hold a posts array");
  if (list.length > CAP) throw new Error(`at most ${CAP} posts, saw ${list.length}`);

  const entries: Entry[] = [];
  const seenDigits = new Set<string>();
  let owner = "";
  for (const [index, item] of list.entries()) {
    if (typeof item !== "string") throw new Error(`posts[${index}] is not text`);
    const found = LINK_SHAPE.exec(item.trim());
    if (!found) throw new Error(`posts[${index}] is not an x.com status link`);
    const handle = found[1].toLowerCase();
    const digits = found[2].replace(/^0+(?=\d)/, "");
    if (handle === HOUSE) throw new Error("the house account cannot enter its own pool");
    if (owner === "") owner = handle;
    if (handle !== owner) throw new Error(`posts mix @${owner} with @${handle}`);
    if (seenDigits.has(digits)) throw new Error(`status ${digits} appears twice`);
    seenDigits.add(digits);
    entries.push({ handle, digits, href: item.trim() });
  }
  return entries;
}

function byNumericId(a: Entry, b: Entry): number {
  if (a.digits.length !== b.digits.length) return a.digits.length - b.digits.length;
  return a.digits < b.digits ? -1 : a.digits > b.digits ? 1 : 0;
}

const sourceDir = process.env.MAKEFUN_BOT_DIR ?? ".";
const targetDir = process.env.MAKEFUN_OUTPUT_DIR ?? ".";
const ordered = readEntries(sourceDir).sort(byNumericId);
mkdirSync(targetDir, { recursive: true });
writeFileSync(
  join(targetDir, "POSTS.json"),
  JSON.stringify({ posts: ordered.map((entry) => entry.href) }, null, 2) + "\n",
);
console.log(
  ordered.length === 0
    ? "ok: no posts listed yet"
    : `ok: ${ordered.length} post(s), all from @${ordered[0].handle}`,
);
for (const entry of ordered) console.log(`  ${entry.digits} ${entry.href}`);
if (ordered.length > 1) {
  const span = BigInt(ordered[ordered.length - 1].digits) - BigInt(ordered[0].digits);
  console.log(`span: ${span} between first and last status id`);
}
