const { chromium } = require("playwright");
(async () => {
const jobs = JSON.parse(process.argv[2]);
const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
for (const j of jobs) {
  const w = j.w || 1400, h = j.h || 1400;
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on("console", (m) => m.type() === "error" && console.log("ERR", m.text()));
  p.on("pageerror", (e) => console.log("PAGEERR", e.message));
  const t = Date.now();
  await p.goto(`http://localhost:8765/render.html?${new URLSearchParams({ scene: j.scene, w, h, ...(j.params || {}) })}`);
  await p.waitForFunction(() => window.__done, null, { timeout: 170000 });
  await p.locator("canvas").screenshot({ path: j.out, omitBackground: true });
  console.log(j.out, Date.now() - t, "ms");
  await p.close();
}
await b.close();
})();
