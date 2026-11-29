// Build the HTML test report from a test case document (+ optional design image and video sets).
// Usage: node build-report.mjs <config.json>
// config = {
//   "doc": "/abs/test_cases/feature.md",          // approved doc with a "## Test results" section
//   "sourceDoc": "test_cases/feature.md",          // shown in the footer
//   "title": "OfferProductSummary Test Report",    // optional <title>; keep it the same across republishes
//   "out": "/abs/scratch/report/index.html",       // artifact page (no doctype; the Artifact tool wraps it)
//   "standalone": "/abs/repo/test_cases/feature.html", // optional copy with doctype + UTF-8 charset
//   "image": { "path": "/abs/card.png", "caption": "Figma …", "alt": "…" },  // optional
//   "videoSets": [ { "label": "SIT · หน้า offer จริง", "short": "SIT", "dir": "videos/sit",
//                    "source": "/abs/videos/sit", "caption": "อัดบนหน้า … zone SIT" } ]
// }
// Video files are expected at <source>/<TC-ID>.(webm|mp4|mov) and are served next to the page at <dir>/<file>.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const cfg = JSON.parse(readFileSync(process.argv[2], "utf8"));
const tmp = join(mkdtempSync(join(tmpdir(), "tc-report-")), "data.json");
execFileSync(process.execPath, [join(here, "parse-doc.mjs"), cfg.doc, tmp], { stdio: "inherit" });
const data = JSON.parse(readFileSync(tmp, "utf8"));

data.sourceDoc = cfg.sourceDoc || cfg.doc;
data.videoSets = (cfg.videoSets || [])
  .filter((s) => existsSync(s.source))
  .map((s) => ({
    label: s.label,
    short: s.short || s.label,
    dir: s.dir,
    caption: s.caption || "",
    files: Object.fromEntries(
      readdirSync(s.source)
        .filter((f) => /\.(webm|mp4|mov)$/i.test(f))
        .sort()
        .map((f) => [f.replace(/\.[^.]+$/, ""), f]),
    ),
  }))
  .map((s) => ({ ...s, ids: Object.keys(s.files) }));
let img = "";
if (cfg.image?.path && existsSync(cfg.image.path)) {
  const ext = cfg.image.path.toLowerCase().endsWith(".jpg") || cfg.image.path.toLowerCase().endsWith(".jpeg") ? "jpeg" : "png";
  img = `data:image/${ext};base64,${readFileSync(cfg.image.path).toString("base64")}`;
  data.figure = { caption: cfg.image.caption || "", alt: cfg.image.alt || "Design reference" };
}

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
let html = readFileSync(join(here, "report-template.html"), "utf8")
  .replace("__TITLE__", () => esc(cfg.title || `${data.titleText} Test Report`))
  .replace("__IMG__", () => img)
  .replace("__DATA__", () => JSON.stringify(data).replace(/</g, "\\u003c"));
new Function(html.match(/<script>([\s\S]*)<\/script>\s*$/)[1]); // syntax check
writeFileSync(cfg.out, html);
if (cfg.standalone) {
  writeFileSync(cfg.standalone, `<!doctype html>\n<html lang="th">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n${html}\n</html>\n`);
}

const type = (f) => (/\.mp4$/i.test(f) ? "video/mp4" : /\.mov$/i.test(f) ? "video/quicktime" : "video/webm");
const files = data.videoSets.flatMap((s) => s.ids.map((id) => ({ path: `${s.dir}/${s.files[id]}`, contentType: type(s.files[id]) })));
console.log(`report: ${cfg.out} (${html.length} bytes) · cases ${data.cases.length} · video sets ${data.videoSets.map((s) => `${s.short}=${s.ids.length}`).join(", ") || "none"}`);
console.log("ARTIFACT_FILES=" + JSON.stringify(files));
