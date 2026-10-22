const { chromium, expect } = require("@playwright/test");
const fs = require("node:fs/promises");
const ts = require("typescript");
const base = process.env.TEST_BASE_URL || "http://127.0.0.1:3000";
const check = expect.configure({ timeout: 20000 });
const fixture = {
  document: {
    version: 1,
    profile: {
      birthYear: 1995,
      birthCity: "杭州",
      currentCity: "上海",
      birthCityLat: 30.27,
      birthCityLng: 120.15,
    },
    nodes: [
      {
        id: "music-personal",
        title: "出生在杭州",
        titleEn: "Born in Hangzhou",
        description: "合成测试记忆。",
        descriptionEn: "Synthetic fixture.",
        year: 1995,
        userAge: 0,
        city: "杭州",
        cityEn: "Hangzhou",
        lat: 30.27,
        lng: 120.15,
        category: "personal",
        importance: 7,
        emotionalTone: "warm",
        source: "user",
        timePrecision: "year",
        position: [0, 37, 0],
      },
    ],
    connections: [],
    branches: [],
    composer: "",
    locale: "zh",
  },
  mapId: null,
  revision: 0,
  dirty: true,
};
async function initContext(context, unsupported = false) {
  await context.addInitScript(
    ({ fixture, unsupported }) => {
      if (!localStorage.getItem("startrace-map-v1:guest"))
        localStorage.setItem("startrace-map-v1:guest", JSON.stringify(fixture));
      window.__musicProbe = {
        contexts: [],
        masters: [],
        analysers: [],
        created: 0,
        active: 0,
        maxActive: 0,
      };
      const Native = window.AudioContext || window.webkitAudioContext;
      const originalConnect = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (destination, ...args) {
        const result = originalConnect.call(this, destination, ...args);
        if (destination instanceof AudioDestinationNode) {
          const analyser = this.context.createAnalyser();
          analyser.fftSize = 2048;
          originalConnect.call(this, analyser);
          window.__musicProbe.masters.push(this);
          window.__musicProbe.analysers.push(analyser);
        }
        return result;
      };
      if (unsupported) {
        window.AudioContext = undefined;
        window.webkitAudioContext = undefined;
      } else if (Native) {
        window.AudioContext = class extends Native {
          constructor(...args) {
            super(...args);
            window.__musicProbe.contexts.push(this);
          }
          createOscillator() {
            const oscillator = super.createOscillator(),
              p = window.__musicProbe;
            p.created++;
            p.active++;
            p.maxActive = Math.max(p.maxActive, p.active);
            oscillator.addEventListener("ended", () => p.active--);
            return oscillator;
          }
        };
      }
      class SpeechStub {
        start() {}
        stop() {
          this.onend?.();
        }
        abort() {
          this.onend?.();
        }
      }
      window.SpeechRecognition = SpeechStub;
      window.webkitSpeechRecognition = SpeechStub;
    },
    { fixture, unsupported },
  );
  await context.route("**/api/era-memory", (r) =>
    r.fulfill({ json: { nodes: [], connections: [] } }),
  );
}
(async () => {
  await fs.mkdir(".tmp/background-music", { recursive: true });
  const browser = await chromium.launch({
    executablePath:
      process.env.PLAYWRIGHT_EXECUTABLE_PATH ||
      "/Users/zyc/Library/Caches/ms-playwright/chromium_headless_shell-1223/chrome-headless-shell-mac-arm64/chrome-headless-shell",
    headless: true,
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  const errors = [];
  try {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
    });
    await initContext(context);
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(base + "/zh");
    await page.getByRole("button", { name: "星图", exact: true }).click();
    await check
      .poll(() => page.evaluate(() => window.__musicProbe.contexts.length))
      .toBe(0);
    await page.getByRole("button", { name: "星图设置", exact: true }).click();
    const settings = page.getByRole("region", {
      name: "背景音乐",
      exact: true,
    });
    await check(settings).toHaveAttribute("data-music-status", "off");
    await settings
      .getByRole("button", { name: "播放背景音乐", exact: true })
      .click();
    await check(settings).toHaveAttribute("data-music-status", "playing");
    const rms = () =>
      page.evaluate(() => {
        const a = window.__musicProbe.analysers[0];
        if (!a) return 0;
        const data = new Float32Array(a.fftSize);
        a.getFloatTimeDomainData(data);
        return Math.sqrt(data.reduce((s, v) => s + v * v, 0) / data.length);
      });
    await check.poll(rms).toBeGreaterThan(0.001);
    const audibleRms = await rms();
    await settings.getByLabel("音乐音量", { exact: true }).evaluate((input) => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      ).set.call(input, "65");
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await check(settings.locator("output")).toHaveText("65%");
    await check
      .poll(() =>
        page.evaluate(
          () =>
            JSON.parse(localStorage.getItem("startrace-music")).state.volume,
        ),
      )
      .toBe(0.65);
    await page.screenshot({
      path: ".tmp/background-music/mobile-settings.png",
    });
    await page
      .getByRole("button", { name: "收起星图设置", exact: true })
      .click();
    await page.getByRole("button", { name: "星系", exact: true }).click();
    await check(page.locator(".music-floating")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.getByRole("button", { name: "全屏看星图" }).click();
    await check(page.locator(".music-floating")).toBeInViewport();
    await page.screenshot({
      path: ".tmp/background-music/immersive-control.png",
    });
    await page.locator(".music-floating").click();
    await check
      .poll(() => page.evaluate(() => window.__musicProbe.contexts[0].state))
      .toBe("suspended");
    await page.locator(".music-floating").click();
    await check.poll(rms).toBeGreaterThan(0.001);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "时间线", exact: true }).click();
    await check(
      page.locator(".workspace-header .music-toggle"),
    ).toHaveAttribute("aria-pressed", "true");
    expect(await page.evaluate(() => window.__musicProbe.contexts.length)).toBe(
      1,
    );
    await page.getByRole("button", { name: "星图", exact: true }).click();
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", {
        configurable: true,
        get: () => true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await check
      .poll(() => page.evaluate(() => window.__musicProbe.contexts[0].state))
      .toBe("suspended");
    await page.evaluate(() => {
      delete document.hidden;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await check(page.locator(".music-floating")).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await page.locator(".music-floating").click();
    await check.poll(rms).toBeGreaterThan(0.001);
    await page.getByRole("button", { name: "记一件事", exact: true }).click();
    await page
      .getByRole("button", { name: "语音输入 / Voice input", exact: true })
      .click();
    await check
      .poll(() => page.evaluate(() => window.__musicProbe.contexts[0].state))
      .toBe("suspended");
    await check(page.locator(".music-floating")).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await page.keyboard.press("Escape");
    await page.locator(".music-floating").click();
    await check.poll(rms).toBeGreaterThan(0.001);
    for (let i = 0; i < 6; i++) {
      await page.locator(".music-floating").click();
      await page.locator(".music-floating").click();
    }
    await check(page.locator(".music-floating")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.waitForTimeout(8500);
    expect(await page.evaluate(() => window.__musicProbe.contexts.length)).toBe(
      1,
    );
    const probe = await page.evaluate(() => ({
      created: window.__musicProbe.created,
      maxActive: window.__musicProbe.maxActive,
      active: window.__musicProbe.active,
    }));
    expect(probe.active).toBeLessThanOrEqual(24);
    await page.reload();
    await page.getByRole("button", { name: "星图", exact: true }).click();
    await page.getByRole("button", { name: "星图设置", exact: true }).click();
    await check(settings).toHaveAttribute("data-music-status", "off");
    await check(settings.locator("output")).toHaveText("65%");
    expect(await page.evaluate(() => window.__musicProbe.contexts.length)).toBe(
      0,
    );
    const scoreSource = ts.transpileModule(
      await fs.readFile("src/lib/audio/ambientScore.ts", "utf8"),
      {
        compilerOptions: {
          target: ts.ScriptTarget.ES2022,
          module: ts.ModuleKind.ES2022,
        },
      },
    ).outputText;
    const offline = await page.evaluate(async (source) => {
      const url = URL.createObjectURL(
        new Blob([source], { type: "text/javascript" }),
      );
      const score = await import(url);
      URL.revokeObjectURL(url);
      const sampleRate = 22050,
        ctx = new OfflineAudioContext(
          2,
          Math.ceil(sampleRate * 72),
          sampleRate,
        ),
        graph = score.createAmbientGraph(ctx, 0.65);
      for (let i = 0; i < 9; i++)
        score.scheduleAmbientChord(
          ctx,
          graph.input,
          0.05 + i * score.CHORD_SECONDS,
          i,
        );
      const buffer = await ctx.startRendering(),
        left = buffer.getChannelData(0),
        right = buffer.getChannelData(1);
      let peak = 0,
        sum = 0,
        stereo = 0;
      for (let i = 0; i < left.length; i++) {
        peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
        sum += left[i] ** 2;
        stereo += (left[i] - right[i]) ** 2;
      }
      const seconds = 12,
        frames = seconds * sampleRate,
        wav = new ArrayBuffer(44 + frames * 4),
        view = new DataView(wav);
      const text = (offset, s) => {
        for (let i = 0; i < s.length; i++)
          view.setUint8(offset + i, s.charCodeAt(i));
      };
      text(0, "RIFF");
      view.setUint32(4, 36 + frames * 4, true);
      text(8, "WAVE");
      text(12, "fmt ");
      view.setUint32(16, 16, true);
      view.setUint16(20, 1, true);
      view.setUint16(22, 2, true);
      view.setUint32(24, sampleRate, true);
      view.setUint32(28, sampleRate * 4, true);
      view.setUint16(32, 4, true);
      view.setUint16(34, 16, true);
      text(36, "data");
      view.setUint32(40, frames * 4, true);
      for (let i = 0; i < frames; i++) {
        view.setInt16(
          44 + i * 4,
          Math.max(-1, Math.min(1, left[i])) * 32767,
          true,
        );
        view.setInt16(
          46 + i * 4,
          Math.max(-1, Math.min(1, right[i])) * 32767,
          true,
        );
      }
      let binary = "";
      const bytes = new Uint8Array(wav);
      for (let i = 0; i < bytes.length; i += 8192)
        binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
      return {
        peak,
        rms: Math.sqrt(sum / left.length),
        stereo: Math.sqrt(stereo / left.length),
        duration: buffer.duration,
        preview: btoa(binary),
      };
    }, scoreSource);
    expect(offline.peak).toBeLessThan(0.95);
    expect(offline.rms).toBeGreaterThan(0.005);
    expect(offline.stereo).toBeGreaterThan(0.001);
    await fs.writeFile(
      ".tmp/background-music/preview.wav",
      Buffer.from(offline.preview, "base64"),
    );
    delete offline.preview;
    const unsupported = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    await initContext(unsupported, true);
    const unsupportedPage = await unsupported.newPage();
    await unsupportedPage.goto(base + "/zh");
    await unsupportedPage
      .getByRole("button", { name: "星图", exact: true })
      .click();
    await unsupportedPage
      .getByRole("button", { name: "星图设置", exact: true })
      .click();
    const unavailable = unsupportedPage.getByRole("region", {
      name: "背景音乐",
      exact: true,
    });
    await unavailable
      .getByRole("button", { name: "播放背景音乐", exact: true })
      .click();
    await check(unavailable).toHaveAttribute(
      "data-music-status",
      "unsupported",
    );
    expect(errors).toEqual([]);
    console.log(
      JSON.stringify({
        result: "PASS",
        audibleRms,
        offline,
        probe,
        errors,
        checks: [
          "no autoplay or AudioContext before play",
          "real audio output",
          "volume and preference persistence",
          "map/galaxy/timeline retain one context",
          "fullscreen pause/resume",
          "hidden-page pause without automatic resume",
          "voice-input pause",
          "rapid toggle cancellation",
          "72-second score render including loop boundary, no clipping",
          "unsupported-browser feedback",
        ],
      }),
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
