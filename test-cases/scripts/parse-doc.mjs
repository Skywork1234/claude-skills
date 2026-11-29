// Parse a test_cases/<feature>.md document into JSON for the HTML report.
// Usage: node parse-doc.mjs <doc.md> <out.json>
import { readFileSync, writeFileSync } from "node:fs";

const [, , src, out] = process.argv;
const lines = readFileSync(src, "utf8").split("\n");

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const inline = (s) =>
  esc(s)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");

// Minimal markdown list/paragraph renderer (2-space indented nesting).
function mdBlock(block) {
  let html = "";
  const stack = []; // {indent, tag}
  const close = (toIndent) => {
    while (stack.length && stack[stack.length - 1].indent >= toIndent) {
      html += `</li></${stack.pop().tag}>`;
    }
  };
  for (const raw of block) {
    if (!raw.trim()) continue;
    const m = raw.match(/^(\s*)(-|\d+\.)\s+(.*)$/);
    if (!m) {
      close(0);
      html += `<p>${inline(raw.trim())}</p>`;
      continue;
    }
    const indent = m[1].length;
    const tag = m[2] === "-" ? "ul" : "ol";
    const top = stack[stack.length - 1];
    if (!top || indent > top.indent) {
      html += `<${tag}><li>`;
      stack.push({ indent, tag });
    } else {
      close(indent + 1);
      const cur = stack[stack.length - 1];
      if (cur && cur.indent === indent && cur.tag === tag) {
        html += `</li><li>`;
      } else {
        close(indent);
        html += `<${tag}><li>`;
        stack.push({ indent, tag });
      }
    }
    html += inline(m[3]);
  }
  close(0);
  return html;
}

const sectionStart = (name) => lines.findIndex((l) => l.startsWith(`## ${name}`));
const sectionLines = (name) => {
  const s = sectionStart(name);
  if (s < 0) return [];
  let e = lines.findIndex((l, i) => i > s && l.startsWith("## "));
  if (e < 0) e = lines.length;
  return lines.slice(s + 1, e);
};
const tableRows = (ls) =>
  ls
    .filter((l) => l.startsWith("|") && !/^\|\s*-/.test(l))
    .map((l) => l.slice(1, -1).split(" | ").map((c) => c.trim()));

// Header meta
const meta = {};
for (const r of tableRows(lines.slice(0, 16))) if (r[0]) meta[r[0]] = r[1];

// Case table
const tc = sectionLines("Test cases");
const cases = tableRows(tc)
  .filter((r) => /^TC-/.test(r[0]))
  .map(([id, title, level, category, priority, status]) => ({ id, title: inline(title), level, category, priority, status }));
const byId = Object.fromEntries(cases.map((c) => [c.id, c]));

// Detail blocks + groups
let group = "";
for (let i = 0; i < tc.length; i++) {
  const l = tc[i];
  if (!l.startsWith("### ")) continue;
  const m = l.match(/^### (TC-[A-Z]+-\d+) — /);
  if (!m) { group = l.slice(4).trim(); continue; }
  const body = [];
  let j = i + 1;
  for (; j < tc.length && !tc[j].startsWith("### ") && !tc[j].startsWith("---"); j++) body.push(tc[j]);
  const c = byId[m[1]];
  if (!c) continue;
  c.group = group;
  const kept = body.filter((b) => !b.includes("**Level / Category / Priority / Status:**"));
  c.detail = mdBlock(kept);
  const ex = body.find((b) => b.includes("**Existing test:**"));
  if (ex) c.existingRef = inline(ex.replace(/^\s*-\s*\*\*Existing test:\*\*\s*/, ""));
}

// Results
const tr = sectionLines("Test results");
const results = {};
for (const r of tableRows(tr)) if (/^TC-/.test(r[0])) results[r[0]] = { result: r[2], where: inline(r[3]) };
for (const c of cases) {
  const r = results[c.id];
  if (r) {
    c.result = /fail|ไม่ผ่าน|✗|❌/i.test(r.result) ? "fail" : /pass|ผ่าน/.test(r.result) ? "pass" : /skip/.test(r.result) ? "skip" : /e2e/.test(r.result) ? "e2e" : /manual/.test(r.result) ? "manual" : "other";
    c.where = r.where;
  } else if (c.status === "existing") {
    c.result = "existing";
    c.where = c.existingRef || "";
  } else {
    c.result = "other";
  }
}

// Open questions
const questions = sectionLines("Open questions")
  .filter((l) => /^- \*\*Q\d+\*\*/.test(l))
  .map((l) => {
    const m = l.match(/^- \*\*(Q\d+)\*\*\s*(.*)$/);
    const text = m[2];
    const state = /^Partially/.test(text) ? "partial" : /^Resolved/.test(text) ? "resolved" : "open";
    return { id: m[1], state, html: inline(text) };
  });

const outOfScope = sectionLines("Out of scope").filter((l) => l.startsWith("- ")).map((l) => inline(l.slice(2)));
const coverageMap = tableRows(sectionLines("Coverage map")).slice(1).map(([req, ids]) => ({ req: inline(req), ids: inline(ids) }));
const notes = sectionLines("Notes on existing tests").filter((l) => l.startsWith("- ")).map((l) => inline(l.slice(2)));

// Sub-sections of "## Test results" (### headings). Missing ones come back empty.
const sub = (prefix) => {
  const s = tr.findIndex((l) => l.startsWith(`### ${prefix}`));
  if (s < 0) return [];
  let e = tr.findIndex((l, i) => i > s && l.startsWith("### "));
  if (e < 0) e = tr.length;
  return tr.slice(s + 1, e);
};
const bugLines = sub("Bug").filter((l) => l.trim());
const bugHtml = bugLines.length && !/^-?\s*(none|ไม่มี)/i.test(bugLines[0]) ? mdBlock(bugLines) : "";
const coverage = tableRows(sub("Coverage")).slice(1).map(([file, pct]) => ({ file: file.replace(/`/g, ""), pct: parseFloat(pct), note: inline((pct || "").replace(/^[\d.]+%\s*/, "").replace(/^\(|\)$/g, "")) })).filter((c) => !Number.isNaN(c.pct));
const firstSub = tr.findIndex((l) => l.startsWith("### "));
const runMeta = {};
for (const r of tableRows(tr.slice(0, firstSub < 0 ? tr.length : firstSub))) if (r[0]) runMeta[r[0]] = inline(r[1]);
const e2eNote = inline(sub("E2E").find((l) => l.trim()) || "");
const summary = [...sub("สรุป"), ...sub("Summary")].filter((l) => l.startsWith("- ")).map((l) => inline(l.slice(2)));
const coverageNote = sectionLines("Coverage map").filter((l) => l.trim() && !l.startsWith("|")).map((l) => inline(l.trim())).join(" ");
const h1 = (lines.find((l) => l.startsWith("# ")) || "# Test Cases").slice(2).replace(/^Test Cases:\s*/i, "");

const data = { title: inline(h1), titleText: h1.replace(/`/g, ""), meta: Object.fromEntries(Object.entries(meta).map(([k, v]) => [k, inline(v)])), runMeta, summary, cases, questions, outOfScope, coverageMap, coverageNote, notes, bugHtml, coverage, e2eNote };
writeFileSync(out, JSON.stringify(data));
const count = (k, v) => cases.filter((c) => c[k] === v).length;
console.log("cases", cases.length, "pass", count("result", "pass"), "skip", count("result", "skip"), "e2e", count("result", "e2e"), "manual", count("result", "manual"), "existing", count("result", "existing"), "other", count("result", "other"));
console.log("no detail:", cases.filter((c) => !c.detail).map((c) => c.id), "questions", questions.length, questions.filter((q) => q.state !== "resolved").map((q) => q.id), "coverage", coverage.map((c) => c.pct), "oos", outOfScope.length, "map", coverageMap.length);
