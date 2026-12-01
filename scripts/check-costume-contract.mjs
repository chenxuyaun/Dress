#!/usr/bin/env node
// scripts/check-costume-contract.mjs
//
// Lightweight costume-contract lint, run by the PostToolUse hook on every save
// inside src/ (see .zcode/config.json). It never modifies files and never fixes
// anything: on a violation it prints "<path>:<line>: <message>" and exits 1 so
// the failure surfaces to the user for a manual fix.
//
// Checks (from requirements.md §6.0 / design.md):
//   1. No costume token is referenced or imported outside the costume layer —
//      tokens are read through the CostumeProvider, never hard-coded. This covers
//      both `import ... from ".../tokens/costume*"` and `var(--candle-glow-*)`
//      style references.
//   2. Every element carrying a "glow" class has a data-glow attribute or a
//      glow-state binding (glowOwner / useGlowOwner / glowState) on itself or a
//      nearby line — the "every glow must be justified" rule (AC-01/AC-03).
//   3. No hard-coded hex color outside the costume layer matches a costume token
//      value (the values are collected from the costume token files at run time;
//      with no token files present yet, this check passes trivially).
//
// Usage:
//   node scripts/check-costume-contract.mjs              # hook mode: reads the
//      tool event JSON from stdin and checks tool_input.file_path if it is in src/
//   node scripts/check-costume-contract.mjs <file...>    # check given files
//   node scripts/check-costume-contract.mjs --all        # check every file in src/
//   node scripts/check-costume-contract.mjs --root <dir> # override project root (tests)

import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";

// --- layout configuration (adjust here when the project layout changes) ---
const SRC_DIR = "src";
const COSTUME_LAYER = ["src/costume", "tokens/costume"]; // may touch costume tokens freely
const TOKENS_DIRS = ["tokens/costume", "src/costume/tokens"]; // where token values/names are defined
// Fallback token names from design.md §3.2, used until real token files exist.
const FALLBACK_TOKEN_NAMES = [
  "candle-glow.color", "candle-glow.intensity", "candle-glow.spread",
  "baseline.luminance-ceiling", "fog.opacity.min", "fog.opacity.max",
  "transition.easing", "transition.duration", "shadow.direction", "shadow.length",
];
const GLOW_JUSTIFIER_WINDOW = 6; // lines searched around a glow class for its justification

function fail(message) {
  process.stderr.write(`costume-contract: ${message}\n`);
  process.exit(2); // 2 = deliberate hard failure of the lint itself, not a contract violation
}

function parseArgs(argv) {
  const args = { files: [], all: false, root: process.cwd() };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--all") args.all = true;
    else if (a === "--root") {
      args.root = argv[i + 1] ?? fail("--root needs a directory");
      i += 1; // consume the value so it is not treated as a file
    }
    else if (a.startsWith("--")) fail(`unknown option: ${a}`);
    else args.files.push(a);
  }
  return args;
}

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const p = join(dir, entry.name);
    if (entry.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

function isUnder(path, root, dir) {
  const rel = relative(root, path);
  return rel === dir || rel.startsWith(dir + sep) || rel.startsWith(dir + "/");
}

function inCostumeLayer(path, root) {
  return COSTUME_LAYER.some((d) => isUnder(path, root, d));
}

function normalizeHex(digits) {
  let h = digits.toLowerCase();
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  if (h.length === 8) h = h.slice(0, 6); // drop alpha; #rrggbbaa still matches #rrggbb
  return h.toUpperCase();
}

function dotToKebab(name) {
  return name.split(".").join("-");
}

// Collect the costume token names and hex values the costume layer actually defines.
function loadCostumeTokens(root) {
  const names = new Set();
  const hexes = new Set();
  const files = [];
  for (const d of TOKENS_DIRS) files.push(...walk(join(root, d)));
  for (const f of files) {
    if (!/\.(css|scss|ts|js|mjs|cjs|json)$/i.test(f)) continue;
    let text;
    try {
      text = readFileSync(f, "utf8");
    } catch {
      continue;
    }
    for (const m of text.matchAll(/--([a-z][\w-]*)\s*:/g)) names.add(m[1]);
    // JS/JSON object keys such as "candle-glow.color":
    for (const m of text.matchAll(/["']([a-z][\w-]*(?:\.[\w-]+)+)["']\s*:/g)) names.add(dotToKebab(m[1]));
    for (const m of text.matchAll(/#((?:[0-9a-f]{3}){1,2}|[0-9a-f]{4}(?:[0-9a-f]{4})?)\b/gi)) {
      hexes.add(normalizeHex(m[1]));
    }
  }
  if (names.size === 0) {
    // No token files written yet: fall back to design.md §3.2 so the hook already
    // guards the token names the costume will use.
    for (const t of FALLBACK_TOKEN_NAMES) names.add(dotToKebab(t));
  }
  return { names, hexes };
}

function checkFile(absPath, root, tokens) {
  const rel = relative(root, absPath).split(sep).join("/");
  const violations = [];
  if (inCostumeLayer(absPath, root)) return violations; // the costume layer may use its own tokens
  let text;
  try {
    text = readFileSync(absPath, "utf8");
  } catch {
    return violations; // deleted or unreadable: nothing to check
  }
  const lines = text.split("\n");

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const lineNo = i + 1;

    // Check 1a — direct import of costume token modules.
    for (const m of line.matchAll(/(?:from|import|require)\s*\(?\s*["']([^"']+)["']/g)) {
      if (/tokens[\/\\]costume/.test(m[1])) {
        violations.push(`${rel}:${lineNo}: imports costume tokens directly ("${m[1]}") — tokens must be read through the CostumeProvider, never imported by core code`);
      }
    }

    // Check 1b — direct CSS references to costume token names.
    for (const m of line.matchAll(/var\(\s*(--[\w-]+)/g)) {
      const name = m[1].slice(2);
      const looksLikeCostume = tokens.names.has(name) || /candle|costume/i.test(name);
      if (looksLikeCostume) {
        violations.push(`${rel}:${lineNo}: references costume token "${m[1]}" directly — resolve the semantic variable the CostumeProvider sets instead`);
      }
    }

    // Check 3 — hard-coded hex matching a costume token value.
    for (const m of line.matchAll(/#((?:[0-9a-f]{3}){1,2}|[0-9a-f]{4}(?:[0-9a-f]{4})?)[^0-9a-f]/gi)) {
      if (tokens.hexes.has(normalizeHex(m[1]))) {
        violations.push(`${rel}:${lineNo}: hard-coded costume token value "#${m[1]}" outside the costume layer — it must come from the token layer, not the source`);
      }
    }
  }

  // Check 2 — every "glow" class needs a justification nearby.
  const glowClass = /(?:\bclass(?:Name)?\s*=\s*|\bclass:)(?:"[^"]*\bglow\b"|'[^']*\bglow\b'|\{[^}]*\bglow\b[^}]*\})/i;
  const justifier = /data-glow|glowOwner|useGlowOwner|glowState/i;
  for (let i = 0; i < lines.length; i += 1) {
    if (!glowClass.test(lines[i])) continue;
    const from = Math.max(0, i - GLOW_JUSTIFIER_WINDOW);
    const to = Math.min(lines.length, i + GLOW_JUSTIFIER_WINDOW + 1);
    if (!justifier.test(lines.slice(from, to).join("\n"))) {
      violations.push(`${rel}:${i + 1}: element with a "glow" class has no data-glow attribute or glow-state binding nearby — every glow must be justified by a data value or interaction state`);
    }
  }

  return violations;
}

async function readHookInput() {
  if (process.stdin.isTTY) return null;
  let data = "";
  for await (const chunk of process.stdin) data += chunk;
  if (!data.trim()) return null;
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
}

function hookInputFilePath(event) {
  if (!event || typeof event !== "object") return null;
  const toolInput = event.tool_input;
  if (toolInput && typeof toolInput === "object" && typeof toolInput.file_path === "string") return toolInput.file_path;
  for (const key of ["file_path", "filePath", "path"]) {
    if (typeof event[key] === "string") return event[key];
  }
  return null;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const root = resolve(args.root);
  // Positional files resolve against --root (they already do against cwd when
  // omitted, since --root defaults to cwd); absolute paths are left alone.
  let files = args.files.map((f) => resolve(root, f));

  if (files.length === 0 && !args.all) {
    // Hook mode: the saved path comes from the tool event on stdin.
    const event = await readHookInput();
    const saved = hookInputFilePath(event);
    if (!saved) return; // no stdin event (e.g. run by hand): nothing to check
    files = [resolve(root, saved)];
  } else if (args.all) {
    files = walk(join(root, SRC_DIR));
  }

  const violations = [];
  const tokens = loadCostumeTokens(root);
  for (const file of files) {
    if (!isUnder(file, root, SRC_DIR)) continue; // the hook only guards src/
    violations.push(...checkFile(file, root, tokens));
  }

  if (violations.length > 0) {
    process.stderr.write(
      `Costume contract check failed in ${violations.length} place(s) — fix by hand, this lint never auto-fixes:\n`,
    );
    for (const v of violations) process.stderr.write(`${v}\n`);
    process.exitCode = 1;
  }
}

main().catch((err) => fail(`unexpected error: ${err instanceof Error ? err.message : String(err)}`));
