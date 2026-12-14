// Usage: node scripts/test-video.cjs <directory with 7.mp4, 12.mp4, blank.mp4> [URL]
// Local, private test footage is never part of the published site.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    args: process.env.SOFTWARE ? ["--disable-webgl"] : [],
  });
  const dir = process.argv[2] || "../pitch-video";
  try {
    const p = await b.newPage({
      viewport: { width: 1366, height: 840 },
      acceptDownloads: true,
    });
    const errors = [];
    p.on("pageerror", (e) => {
      console.log(e);
      errors.push(e.message);
    });
    p.setDefaultTimeout(14000);
    const q = (s) => p.locator(s),
      click = (s) => q(s).click();
    const snap = async (name) =>
      p.screenshot({
        path: dir + "/" + name + ".jpg",
        quality: 83,
        fullPage: true,
      });
    await p.goto(process.argv[3] || "http://127.0.0.1:8412/");
    await q("#loading").waitFor({ state: "hidden" });
    await click("#videoMode");
    await snap("choose");
    async function file(f) {
      const t = Date.now();
      await q("#file").setInputFiles(dir + "/" + f + ".mp4");
      await q("#commit").waitFor({ timeout: 80000 });
      await p.waitForFunction(
        () =>
          document.querySelector("#message").innerText.includes("point") ||
          document.querySelector("#message").innerText.includes("No clear"),
      );
      console.log(
        f,
        Date.now() - t,
        await q("#clock").textContent(),
        await q("#message").textContent(),
      );
    }
    await file("7");
    await snap("review");
    await click("#magnify");
    await snap("zoom");
    await click("#magnify");
    assert(await q("#build").isEnabled());
    await click("#build");
    await q("#record").waitFor();
    await click("#finish");
    await snap("replay");
    await click("#refZoom");
    await click("#refZoom");
    await click("#tunnel");
    await q("#angle").selectOption("side");
    await q("#hand").selectOption("1");
    await click(".camera button:nth-child(3)");
    await click("#record");
    await q('#download, #stopExport:text-is("Close")')
      .first()
      .waitFor({ timeout: 90000 });
    const ready = p.waitForEvent("download");
    await click("#download");
    const download = await ready;
    console.log(download.suggestedFilename());
    await download.saveAs(dir + "/" + download.suggestedFilename());
    await click("#stopExport");
    await click("#editTrack");
    await click("#removeMark");
    await click("#dismiss");
    await click("#start");
    await p.setViewportSize({ width: 375, height: 812 });
    await snap("small");
    await click("#newVideo");
    await file("12");
    await snap("smalledit");
    assert(await q("#build").isEnabled());
    await click("#build");
    await q("#studio").waitFor({ state: "hidden" });
    await click("#finish");
    await snap("smallreplay");
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await click("#lab");
    assert.equal(await q("#gap").innerText(), "30.5");
    await click("#videoMode");
    await file("blank");
    assert(await q("#build").isDisabled());
    for (const [x, y] of [
      [50, 60],
      [90, 56],
      [130, 60],
    ]) {
      await click("#nextFrame");
      await p.waitForTimeout(140);
      await q("#film").click({ position: { x, y } });
    }
    await click("#build");
    await q("#record").waitFor();
    await click("#quiz");
    await q(".pick").first().waitFor();
    await click("#lab");
    assert.deepEqual(errors, []);
    console.log("video studio OK");
  } finally {
    await b.close();
  }
})();
