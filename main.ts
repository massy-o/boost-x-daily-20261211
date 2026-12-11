// boost-x entry helper: validate POSTS.json and emit a counts placeholder.
//
// The house reads POSTS.json from this repository and reads every post it
// names from X itself; nothing this program writes is scored. The program
// still has a job: prove the list is well formed (1 to 4 post URLs, each a
// real X status address) and leave a makefun/x-posts-counts/v1 placeholder
// in the output directory, which the house later replaces with its own
// reading of the posts' counts.
//
// Node 22, standard library only, no network. Runs must be deterministic:
// the same input file produces byte-identical output on every run.

import { readFileSync, writeFileSync, mkdirSync, chmodSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const COUNTS_FORMAT = "makefun/x-posts-counts/v1";
const MAX_POSTS = 4;

// One parsed post entry: the address as written, the account handle (null
// for the /i/web/status/ form, which names no handle) and the numeric id.
interface PostRef {
  url: string;
  handle: string | null;
  id: string;
}

// Parse one address into a PostRef, or return null when it is not an X
// status URL. Accepted shapes:
//   https://x.com/<handle>/status/<id>
//   https://twitter.com/<handle>/status/<id>
// with an optional www. or mobile. subdomain, an optional query string or
// fragment after the id, and the handle-less /i/web/status/<id> form.
function parsePostUrl(raw: string): PostRef | null {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null;
  }
  const host = parsed.hostname.toLowerCase().replace(/^(www\.|mobile\.)/, "");
  if (host !== "x.com" && host !== "twitter.com") {
    return null;
  }
  const parts = parsed.pathname.split("/").filter((p) => p.length > 0);
  if (parts.length === 3 && parts[1] === "status" && /^\d+$/.test(parts[2])) {
    return { url: raw, handle: parts[0], id: parts[2] };
  }
  if (
    parts.length === 4 &&
    parts[0] === "i" &&
    parts[1] === "web" &&
    parts[2] === "status" &&
    /^\d+$/.test(parts[3])
  ) {
    return { url: raw, handle: null, id: parts[3] };
  }
  return null;
}

// Read and validate POSTS.json from the repository root (the directory that
// holds this program, wherever the process itself was started from). Throws
// an Error with a plain message on any problem:
// the file must be a JSON object of the form {"posts": [...]}, holding 1 to
// 4 addresses, every one a string that parses as an X status URL, and all
// named posts must come from a single X account (the handle-less form is
// checked by id only, since it names no handle).
function loadPosts(postsPath: string): { rawText: string; posts: PostRef[] } {
  // Some editors save JSON with a UTF-8 byte-order mark, which JSON.parse
  // rejects; drop it so such a file still validates, and hand the cleaned
  // text back so the copy written to the output carries no BOM either.
  const rawText = readFileSync(postsPath, "utf8").replace(/^\uFEFF/, "");
  let data: unknown;
  try {
    data = JSON.parse(rawText);
  } catch {
    throw new Error(`POSTS.json is not valid JSON: ${postsPath}`);
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    throw new Error('POSTS.json must be a JSON object like {"posts": [...]}');
  }
  const list = (data as { posts?: unknown }).posts;
  if (!Array.isArray(list)) {
    throw new Error('POSTS.json must hold a "posts" array');
  }
  if (list.length < 1 || list.length > MAX_POSTS) {
    throw new Error(
      `POSTS.json must name 1 to ${MAX_POSTS} posts, got ${list.length}`,
    );
  }
  const posts: PostRef[] = [];
  let account: string | null = null;
  for (const item of list) {
    if (typeof item !== "string") {
      throw new Error("every entry in POSTS.json must be a URL string");
    }
    const ref = parsePostUrl(item);
    if (ref === null) {
      throw new Error(`not an X post address: ${item}`);
    }
    if (ref.handle !== null) {
      const handle = ref.handle.toLowerCase();
      if (account === null) {
        account = handle;
      } else if (handle !== account) {
        throw new Error(
          `posts come from more than one X account: ${account} and ${handle}`,
        );
      }
    }
    posts.push(ref);
  }
  return { rawText, posts };
}

// Collapse repeats: the same post named twice, in any form of its address,
// counts once. Returns the posts with duplicate ids removed, order kept.
function uniquePosts(posts: PostRef[]): PostRef[] {
  const seen = new Set<string>();
  const out: PostRef[] = [];
  for (const post of posts) {
    if (!seen.has(post.id)) {
      seen.add(post.id);
      out.push(post);
    }
  }
  return out;
}

// Build the placeholder counts document. Every count starts at zero: the
// house takes its own reading of each post from X and writes the real
// document over this one, so the values here only need the right shape —
// the v1 format, one row per listed post, marked as not yet read.
function buildCountsDocument(posts: PostRef[]): string {
  const rows = posts.map((post) => ({
    id: post.id,
    url: post.url,
    public: true,
    read: false,
    views: 0,
    likes: 0,
    replies: 0,
    reposts: 0,
    quotes: 0,
  }));
  const doc = { format: COUNTS_FORMAT, posts: rows };
  return JSON.stringify(doc, null, 2) + "\n";
}

function main(): void {
  // POSTS.json lives beside this program in the repository, not in the
  // caller's working directory: the grader starts the process from "/" with
  // the repository mounted elsewhere, so a cwd-relative lookup misses it.
  const postsPath =
    process.env.MAKEFUN_BOT_DIR !== undefined
      ? join(process.env.MAKEFUN_BOT_DIR, "POSTS.json")
      : fileURLToPath(new URL("./POSTS.json", import.meta.url));
  const { rawText, posts } = loadPosts(postsPath);

  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(outDir, { recursive: true });

  // A verbatim copy of the validated list, as the entry's hand-in record.
  // Written as a fresh file (never copied, so no read-only source mode is
  // carried over) and pinned to 0644, the mode the output directory allows.
  const postsOut = join(outDir, "POSTS.json");
  writeFileSync(postsOut, rawText);
  chmodSync(postsOut, 0o644);
  // The placeholder counts file the house replaces with its own reading.
  const countsOut = join(outDir, "posts.counts.json");
  writeFileSync(countsOut, buildCountsDocument(uniquePosts(posts)));
  chmodSync(countsOut, 0o644);

  console.log(`ok: ${posts.length} post(s) validated, output in ${outDir}`);
}

try {
  main();
} catch (err) {
  console.error(`error: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}
