const assert = require("node:assert/strict"),
  { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({
    channel: "chrome",
    args: process.env.SOFTWARE ? ["--disable-webgl"] : [],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1366, height: 840 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (e) => {
      if (e.type() === "error" && !e.text().includes("favicon"))
        console.log(e.text().slice(0, 180));
    });
    const url = process.argv[2] || "http://127.0.0.1:8412/";
    await p.goto(url);
    const loc = (q) => p.locator(q),
      click = (q) => loc(q).first().click(),
      get = (q) => loc(q).textContent();
    const snap = async (n) => {
      if (process.env.SHOTS) {
        await p.waitForTimeout(260);
        await p.screenshot({
          path: process.env.SHOTS + "/" + n + ".png",
          fullPage: true,
        });
      }
    };
    const fit = async () =>
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        "page overflow",
      );
    await loc("#loading").waitFor({ state: "hidden", timeout: 20000 });
    assert.equal(await get("#gap"), "30.5");
    await snap("main");
    await click("#tunnel");
    assert.equal(await get("#gap"), "1.4");
    await loc("#lens.show").waitFor();
    await snap("tunnel");
    await click("#play");
    await p.waitForTimeout(280);
    await click("#play");
    assert(+(await loc("#slider").inputValue()) > 5100);
    await p.selectOption("#speed", "1");
    await click("#sync");
    await click('[data-method="time"]');
    await p.waitForFunction(
      () => document.querySelector("#slider").value === "10000",
    );
    await click("#tunnel");
    assert(+(await get("#gap")) > 40);
    await click("#sync");
    await click('[data-method="depth"]');
    await click("#library");
    await loc("#query").fill("no such pitcher");
    assert.match(await get("#results"), /No match/);
    await loc("#query").fill("skenes");
    await click(".entry");
    assert.equal(await get("#player"), "Paul Skenes");
    await click("#prev");
    await click(".pitch button");
    assert.equal(
      await loc(".pitch button").first().getAttribute("aria-pressed"),
      "false",
    );
    await click(".pitch button");
    await click("#zone");
    await click("#zone");
    await click("#trails");
    await click("#trails");
    await click("#details");
    assert.match(await get("#content"), /Spin rate/);
    await click("#close");
    await click("#expand");
    await p.keyboard.press("Escape");
    await click("#next");
    await click("#prev");
    await p.mouse.move(400, 440);
    await p.mouse.down();
    await p.mouse.move(460, 500);
    await p.mouse.up();
    assert.equal(await loc(".camera [aria-pressed=true]").count(), 0);
    await click("#reset");
    for (const [i, w] of [850, 851, 1024, 625, 626, 375, 320, 390].entries()) {
      await p.setViewportSize({ width: w, height: 840 });
      await fit();
      await loc(".camera button")
        .nth(i % 4)
        .click();
      await snap("frame" + w);
    }
    await click("#reset");
    await p.emulateMedia({ reducedMotion: "reduce" });
    await click("#quiz");
    for (let i = 0; i < 5; i++) {
      assert(await loc("#stats").isHidden());
      assert.equal(await loc(".tag:visible").count(), 0);
      await click("#finish");
      assert(+(await loc("#slider").inputValue()) < 5200);
      if (i === 0) await snap("blind");
      await click(".pick");
      assert.equal(await loc("#slider").inputValue(), "10000");
      await fit();
      if (i < 4) await click("#advance");
    }
    await click("#inspect");
    assert(await loc("#stats").isVisible());
    await click("#guide");
    await p.keyboard.press("Escape");
    await fit();
    assert.deepEqual(errors, []);
    console.log(
      "Layout, throw, timing, lens, controls, library and five blind rounds passed",
      url,
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
