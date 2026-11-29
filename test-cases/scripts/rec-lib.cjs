// Record one video per test case with Playwright (library API, no test runner).
// Used by a small per-feature script, e.g. scratchpad/record.cjs:
//
//   const { recordAll } = require("<skill-dir>/scripts/rec-lib.cjs");
//   recordAll({
//     playwright: "/abs/repo/node_modules/@playwright/test",   // or ".../playwright"
//     baseUrl: "http://localhost:3000",
//     zone: "SIT",                                               // shown in the overlay
//     outDir: "/abs/scratch/videos/sit",
//     scope: '[data-testid="offer_product_summary"]',            // default container for {role,name} targets
//     cases: [{
//       id: "TC-PCARD-010", url: "/best-offer/<id>?color=silver",
//       title: "…", expected: "…",
//       net: "^/v[12]/(products|offers)",   // optional: log matching responses (status + path + query) in the overlay
//       netParams: ["phoneNumber", "customerType"], // optional: only show these query params in the log
//       slow: { pattern: "**/v2/products/**", ms: 1800 },  // optional: delay matching requests
//       aria: true,                          // optional: show aria-label / aria-pressed of buttons in scope
//       ready: '[data-testid^="product_card_"]', // optional: wait for this instead of scope (case starts on another page)
//       steps: [
//         { note: "แตะ 512GB", click: { role: "button", name: "512GB" } },
//         { note: "มี badge", highlight: '[data-testid="offer_product_image"]' },
//         { note: "จอ 375px", viewport: [375, 720] },
//         { note: "กรอกเบอร์", fill: { target: '[data-testid="verify_phone_input"]', value: "0810000001" } },
//         { note: "ปิด dialog ถ้ามี", click: '[data-testid="error_dialog_confirm"]', optional: true },
//         { note: "ราคา 1,000", frame: 2 },   // harness pages: window.__harness.setFrame(2)
//       ],
//     }],
//   }, process.argv.slice(2));            // optional filter: record only these ids (suffix match)
//
// A target is a Playwright selector string, or { role, name, exact = true, within = scope }.
// Red frame = about to click, blue frame = look here. Videos land in outDir/<id>.webm.
const fs = require("node:fs");
const path = require("node:path");

function locate(page, target, scope) {
  if (typeof target === "string") return page.locator(target);
  const root = target.within || scope;
  const base = root ? page.locator(root) : page;
  return base.getByRole(target.role || "button", { name: target.name, exact: target.exact !== false });
}

async function overlay(page, d) {
  await page.evaluate((d) => {
    let el = document.getElementById("rec-ov");
    if (!el) {
      el = document.createElement("div");
      el.id = "rec-ov";
      Object.assign(el.style, { position: "fixed", left: "12px", right: "12px", bottom: "12px", zIndex: 99999, background: "rgba(21,23,28,.94)", color: "#fff", borderRadius: "12px", padding: "10px 14px", font: "13px/1.45 system-ui, sans-serif", pointerEvents: "none", boxShadow: "0 6px 24px rgba(0,0,0,.25)" });
      document.body.appendChild(el);
    }
    const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
    el.innerHTML =
      `<div style="opacity:.7;font-family:ui-monospace,monospace">${esc(d.id)} · zone ${esc(d.zone)}</div>` +
      `<div style="font-weight:600;font-size:15px">${esc(d.title)}</div>` +
      `<div style="opacity:.8">Expected: ${esc(d.expected)}</div>` +
      (d.note ? `<div style="margin-top:6px;font-size:15px;font-weight:600;color:#ffd166">ขั้นที่ ${d.i + 1}/${d.n} · ${esc(d.note)}</div>` : "") +
      (d.log && d.log.length ? `<div style="margin-top:6px;font-family:ui-monospace,monospace;font-size:11px;opacity:.85">${d.log.slice(-5).map(esc).join("<br>")}</div>` : "");
  }, d);
}

async function mark(page, loc, kind) {
  await loc.scrollIntoViewIfNeeded().catch(() => {});
  const box = await loc.boundingBox({ timeout: 5000 }).catch(() => null);
  if (!box) return;
  await page.evaluate(({ box, kind }) => {
    document.getElementById("rec-hl")?.remove();
    const el = document.createElement("div");
    el.id = "rec-hl";
    const color = kind === "click" ? "#E6041E" : "#2F6BFF";
    Object.assign(el.style, { position: "fixed", left: `${box.x - 6}px`, top: `${box.y - 6}px`, width: `${box.width + 12}px`, height: `${box.height + 12}px`, border: `3px solid ${color}`, borderRadius: "10px", pointerEvents: "none", boxShadow: `0 0 0 6px ${color}33`, zIndex: 99998 });
    document.body.appendChild(el);
  }, { box, kind });
}
const clearMark = (page) => page.evaluate(() => document.getElementById("rec-hl")?.remove());

async function ariaRows(page, scope) {
  if (!scope) return [];
  return page.evaluate((sel) => Array.from(document.querySelectorAll(`${sel} button`)).map((b) => `${b.getAttribute("aria-label") || b.textContent} aria-pressed=${b.getAttribute("aria-pressed")}`), scope);
}

async function recordCase(browser, opts, c) {
  const size = opts.size || { width: 1024, height: 720 };
  const tmp = path.join(opts.outDir, ".tmp");
  const context = await browser.newContext({ viewport: size, deviceScaleFactor: 1, recordVideo: { dir: tmp, size } });
  const page = await context.newPage();
  try {
    await runSteps(page, opts, c);
  } finally {
    const video = page.video();
    await context.close();
    const src = await video.path().catch(() => null);
    if (src && fs.existsSync(src)) fs.renameSync(src, path.join(opts.outDir, `${c.id}.webm`));
  }
}

async function runSteps(page, opts, c) {
  const log = [];
  if (c.net) {
    const re = new RegExp(c.net);
    const short = (u) => {
      const q = [...u.searchParams].filter(([k]) => !c.netParams || c.netParams.includes(k)).map(([k, v]) => `${k}=${v}`).join("&");
      return `${u.pathname.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/, "{id}")}${q ? "?" + q : ""}`.slice(0, 110);
    };
    page.on("response", (r) => {
      const u = new URL(r.url());
      if (re.test(u.pathname)) log.push(`${r.status()} ${r.request().method()} ${short(u)}`);
    });
  }
  if (c.slow) {
    await page.route(c.slow.pattern, async (route) => { await new Promise((r) => setTimeout(r, c.slow.ms)); await route.continue(); });
  }
  const url = /^https?:/.test(c.url) ? c.url : opts.baseUrl + c.url;
  await page.goto(url, { waitUntil: "networkidle", timeout: 60000 });
  const ready = c.ready ?? opts.scope; // selector that must be visible before recording starts
  if (ready) await page.locator(ready).first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(1000);
  log.length = 0;
  const base = { id: c.id, zone: opts.zone || "local", title: c.title, expected: c.expected, n: c.steps.length };
  const extra = async () => (c.aria ? ariaRows(page, opts.scope) : log);
  await overlay(page, { ...base, note: "", log: await extra() });
  await page.waitForTimeout(900);
  for (let i = 0; i < c.steps.length; i++) {
    const st = c.steps[i];
    if (st.viewport) await page.setViewportSize({ width: st.viewport[0], height: st.viewport[1] });
    if (typeof st.frame === "number") await page.evaluate((f) => window.__harness?.setFrame?.(f), st.frame);
    await overlay(page, { ...base, note: st.note, i, log: await extra() });
    await page.waitForTimeout(400);
    if (st.fill) {
      const loc = locate(page, st.fill.target, opts.scope).first();
      await mark(page, loc, "click");
      await page.waitForTimeout(500);
      await loc.click();
      await loc.pressSequentially(String(st.fill.value), { delay: 90 });
      await clearMark(page);
      await page.waitForTimeout(500);
    }
    if (st.click) {
      const loc = locate(page, st.click, opts.scope).first();
      const visible = await loc.waitFor({ state: "visible", timeout: st.optional ? 3000 : 10000 }).then(() => true).catch(() => false);
      if (visible || !st.optional) {
        await mark(page, loc, "click");
        await page.waitForTimeout(650);
        await loc.click();
        await clearMark(page);
        await page.waitForTimeout(st.wait ?? 1700);
      }
    }
    if (st.highlight) {
      await mark(page, locate(page, st.highlight, opts.scope).first(), "look");
      await overlay(page, { ...base, note: st.note, i, log: await extra() });
      await page.waitForTimeout(st.click ? 1300 : (st.wait ?? 1700));
    } else if (!st.click) {
      await page.waitForTimeout(st.wait ?? 1500);
    }
    await clearMark(page);
  }
  await page.waitForTimeout(600);
}

async function recordAll(opts, only = []) {
  const { chromium } = require(opts.playwright);
  fs.mkdirSync(path.join(opts.outDir, ".tmp"), { recursive: true });
  const browser = await chromium.launch();
  const list = opts.cases.filter((c) => !only.length || only.some((o) => c.id.endsWith(o)));
  const failed = [];
  for (const c of list) {
    try { await recordCase(browser, opts, c); console.log("ok", c.id); }
    catch (e) {
      failed.push(c.id);
      fs.rmSync(path.join(opts.outDir, `${c.id}.webm`), { force: true }); // don't keep a half-recorded video
      console.log("FAIL", c.id, String(e.message).split("\n")[0]);
    }
  }
  await browser.close();
  fs.rmSync(path.join(opts.outDir, ".tmp"), { recursive: true, force: true });
  console.log("done", list.length - failed.length, "/", list.length, failed.length ? "failed: " + failed.join(",") : "");
  return failed;
}

module.exports = { recordAll };
