import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const output = fileURLToPath(new URL("../dist/", import.meta.url));
const base = `${(process.env.PUBLIC_SITE_BASE || "/").replace(/\/$/, "")}/`;
const origin = "https://site.test";
const filesIn = (directory) => readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
  const path = join(directory, entry.name);
  return entry.isDirectory() ? filesIn(path) : [path];
});
const pages = filesIn(output).filter((file) => file.endsWith(".html"));

test("the site builds its main sections without publishing résumé routes or drafts", () => {
  for (const file of ["index.html", "projects/index.html", "writing/index.html"]) {
    assert.ok(existsSync(join(output, file)), file);
  }
  assert.ok(pages.length >= 3);
  assert.ok(!existsSync(join(output, "resume")));
  assert.ok(!existsSync(join(output, "docs")));
  for (const page of pages) {
    const html = readFileSync(page, "utf8");
    assert.match(html, /<title>\s*[^<\s][^<]*<\/title>/, `${page}: nonempty page title`);
    assert.equal((html.match(/<h1\b/g) || []).length, 1, `${page}: one main heading`);
    assert.match(html, /<main\b[^>]*id="main"/);
    assert.doesNotMatch(html, /href="[^"]*\/resume(?:\/|")/);
  }
});

test("GitHub Pages gets a custom 404 with recovery links that work from nested missing URLs", () => {
  const html = readFileSync(join(output, "404.html"), "utf8");
  const navigation = html.match(/<nav class="link-list" aria-label="[^"]+">([\s\S]*?)<\/nav>/)?.[1];
  assert.ok(navigation);
  const links = [...navigation.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(links, [base, `${base}projects/`, `${base}writing/`]);
  const missingUrl = new URL(`${base}old/blog/missing-post/`, origin);
  for (const [, value] of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    if (value.startsWith("#")) continue;
    const target = new URL(value.replaceAll("&amp;", "&"), missingUrl);
    if (target.origin !== origin) continue;
    assert.ok(target.pathname.startsWith(base), value);
    const path = join(output, decodeURIComponent(target.pathname.slice(base.length)), target.pathname.endsWith("/") ? "index.html" : "");
    assert.ok(existsSync(path), `404 resource breaks at a nested URL: ${value}`);
  }
});

test("local links, fragments, images, scripts, and styles resolve under the configured base", () => {
  for (const page of pages) {
    const html = readFileSync(page, "utf8");
    const url = new URL(base + relative(output, page).replace(/index\.html$/, ""), origin);
    const targets = [
      ...[...html.matchAll(/\b(?:href|src)="([^"]+)"/g)].map((match) => match[1]),
      ...[...html.matchAll(/\bsrcset="([^"]+)"/g)].flatMap((match) =>
        match[1].split(",").map((candidate) => candidate.trim().split(/\s+/)[0])),
    ];
    for (const value of targets) {
      const target = new URL(value.replaceAll("&amp;", "&"), url);
      if (target.origin !== origin) continue;
      assert.ok(target.pathname.startsWith(base), `${page}: link escapes base: ${value}`);
      const path = join(output, decodeURIComponent(target.pathname.slice(base.length)), target.pathname.endsWith("/") ? "index.html" : "");
      assert.ok(existsSync(path), `${page}: missing target: ${value}`);
      if (target.hash && path.endsWith(".html")) {
        const id = decodeURIComponent(target.hash.slice(1));
        assert.ok(readFileSync(path, "utf8").includes(`id="${id}"`), `${page}: missing fragment: ${value}`);
      }
    }
  }
});

test("RunePaper Studio ships the original licensed catalog and a route-only browser runner", () => {
  const studioPath = join(output, "runepaper/index.html");
  const html = readFileSync(studioPath, "utf8");
  const home = readFileSync(join(output, "index.html"), "utf8");
  assert.ok(home.includes(`href="${base}runepaper/">RunePaper Studio</a>`));
  assert.match(html, /data-background-autostart="false"/);
  assert.doesNotMatch(home, /data-background-autostart=/);

  const ids = ["DriftField", "JadeRibbons", "RuneDodeca", "SolarisRings", "TideCaustics", "EverforestMist",
    "LiquidObsidian", "SynthGridHorizon", "BioluminescentReef", "SacredGeometry", "PrismCaustics", "VelvetAurora",
    "AnalogWaves", "CosmicNebula", "EmeraldCathedral", "CyberRain"];
  const picker = html.match(/<select\b[^>]*\bdata-rp-shader\b[^>]*>([\s\S]*?)<\/select>/)?.[1];
  assert.ok(picker, "shader picker is present at build time");
  assert.deepEqual([...picker.matchAll(/<option value="([^"]+)"/g)].map((match) => match[1]), ids);
  const assets = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+\.js)"/g)].map((match) => match[1]);
  const runner = assets.find((url) => url.startsWith(`${base}_astro/runepaper.`));
  assert.ok(runner, "studio script is bundled as a local asset");
  const script = readFileSync(join(output, runner.slice(base.length)), "utf8");
  for (const id of ids) assert.match(script, new RegExp(`"?id"?:\s*"${id}"`), `${id} is in the browser bundle`);
  for (const page of pages.filter((file) => file !== studioPath)) {
    assert.ok(!readFileSync(page, "utf8").includes(runner), "studio code is not loaded on other pages");
  }

  const license = readFileSync(join(output, "runepaper-assets/GPL-3.0.txt"), "utf8");
  assert.match(license, /GNU GENERAL PUBLIC LICENSE\s+Version 3/);
  const source = readFileSync(join(output, "runepaper-assets/source.txt"), "utf8");
  assert.match(source, /^Modified 2026-12-23 for the browser:/m);
  const catalog = JSON.parse(source.match(/===== src\/lib\/runepaper\/community\.json =====\n([\s\S]*?)\n=====/)?.[1]);
  assert.deepEqual(catalog.map(({ id }) => id), ids);
  assert.ok(catalog.every(({ author, license, source }) => author === "RunePaper" && license === "GPL-3.0-only" &&
    /SPDX-License-Identifier: GPL-3.0-only/.test(source) && /void mainImage\(/.test(source)));
  // Concatenated source bytes, in catalog order, copied from RunePaper aa2a10e7.
  assert.equal(createHash("sha256").update(catalog.map(({ source }) => source).join("")).digest("hex"),
    "450af61bb8b5b548304e899d40777474325c7e1fb073d18976b9a442f4e7784a");
  for (const file of ["audio.ts", "emblem.ts", "recipes.glsl", "renderer.ts", "studio.ts", "visuals.glsl"]) {
    assert.ok(source.includes(`===== src/lib/runepaper/${file} =====`));
  }
});

test("RunePaper exposes all recipes and styles, and its audio controls start off", () => {
  const html = readFileSync(join(output, "runepaper/index.html"), "utf8");
  assert.deepEqual([...html.matchAll(/data-recipe="([^"]+)"/g)].map((match) => match[1]), ["off", "soft-glow", "pulse-zoom",
    "heat-shift", "impact-flash", "shock-ring", "prism-bloom", "bass-ripple", "kaleido-pulse", "film-grain", "radial-blur"]);
  const style = html.match(/<select\b[^>]*\bdata-rp-style\b[^>]*>([\s\S]*?)<\/select>/)?.[1];
  assert.ok(style);
  assert.deepEqual([...style.matchAll(/>([^<>]+)<\/option>/g)].map((match) => match[1]),
    ["Off", "Blend", "Pulse", "Drift", "Strobe", "Heat", "Aurora", "Liquid", "Prism", "Vortex"]);
  assert.match(html, /data-rp-test aria-pressed="false"/);
  assert.match(html, /data-rp-mic aria-pressed="false"/);
  assert.match(html, /data-rp-stop disabled/);
  assert.match(html, /data-rp-watermark hidden/);
  assert.match(html, /nix run github:bigFin\/runepaper/);
  for (const repo of ["runepaper", "papertoy", "paperpipes", "paperdrop", "paperx"]) {
    assert.ok(html.includes(`href="https://github.com/bigFin/${repo}"`));
  }
});

test("project images are local, responsive, described, and dimensioned", () => {
  const projectPages = pages.filter((page) => relative(output, page).startsWith("projects/"));
  for (const page of [join(output, "index.html"), ...projectPages]) {
    const html = readFileSync(page, "utf8");
    const images = [...html.matchAll(/<img\b[^>]*>/g)].map((match) => match[0]);
    assert.ok(images.length > 0, `${page}: project imagery is present`);
    for (const image of images) {
      const attributes = Object.fromEntries([...image.matchAll(/([\w:-]+)="([^"]*)"/g)]
        .map((match) => [match[1], match[2]]));
      assert.ok(attributes.src.startsWith(`${base}_astro/`), `${page}: self-hosted image`);
      assert.ok(attributes.alt.trim(), `${page}: meaningful alternative text`);
      assert.ok(Number(attributes.width) > 0 && Number(attributes.height) > 0, `${page}: intrinsic dimensions`);
      assert.ok(attributes.srcset && attributes.sizes, `${page}: responsive sources`);
    }
    if (page === join(output, "index.html") || page === join(output, "projects/index.html")) {
      assert.ok(images.every((image) => image.includes('loading="lazy"')), `${page}: previews load lazily`);
      continue;
    }
    const cover = html.match(/<figure class="detail-page__cover">([\s\S]*?)<\/figure>/)?.[1];
    assert.ok(cover, `${page}: project cover`);
    assert.match(cover, /loading="eager"/);
    assert.match(cover, /<figcaption>/);
    assert.match(cover, /<a\b[^>]*class="project-image-link"[^>]*aria-label="[^"]+"/);
    for (const [, figure] of html.matchAll(/<figure class="project-gallery__figure[^\"]*">([\s\S]*?)<\/figure>/g)) {
      assert.match(figure, /loading="lazy"/, `${page}: gallery images load lazily`);
      assert.match(figure, /<figcaption>/, `${page}: gallery images have captions`);
      assert.match(figure, /<a\b[^>]*class="project-image-link"[^>]*aria-label="[^"]+"/, `${page}: named full-size image link`);
    }
  }
});

test("project image viewers enhance full-size links without replacing their fallback", () => {
  for (const page of pages) {
    const html = readFileSync(page, "utf8");
    const isProjectDetail = /^projects\/[^/]+\/index\.html$/.test(relative(output, page));
    const dialogs = [...html.matchAll(/<dialog\b([^>]*)>([\s\S]*?)<\/dialog>/g)]
      .filter((match) => /\bclass="image-viewer"/.test(match[1]));
    assert.equal(dialogs.length, Number(isProjectDetail), `${page}: viewer only on project details`);
    if (!isProjectDetail) continue;

    const [, attributes, dialog] = dialogs[0];
    assert.doesNotMatch(attributes, /(?:^|\s)open(?:\s|=|$)/, `${page}: viewer starts closed`);
    const titleId = attributes.match(/\baria-labelledby="([^"]+)"/)?.[1];
    assert.ok(titleId, `${page}: named dialog`);
    assert.ok(dialog.includes(`id="${titleId}"`), `${page}: dialog name resolves`);
    for (const mode of ["fit", "actual"]) {
      const button = [...dialog.matchAll(/<button\b[^>]*>/g)]
        .find((match) => match[0].includes(`data-image-viewer-mode="${mode}"`))?.[0];
      assert.ok(button, `${page}: ${mode} sizing control`);
      assert.match(button, /\baria-pressed="(?:true|false)"/, `${page}: exposed sizing state`);
    }
    assert.match(dialog, /<button\b[^>]*\bdata-image-viewer-close(?:\s|=|>)/, `${page}: close control`);
    const stage = dialog.match(/<[^>]*\bclass="image-viewer__stage"[^>]*>/)?.[0];
    assert.ok(stage, `${page}: image viewport`);
    assert.match(stage, /\btabindex="0"/, `${page}: keyboard-scrollable viewport`);
    assert.match(stage, /\brole="region"/, `${page}: viewport semantics`);
    assert.match(stage, /\baria-label="[^"]+"/, `${page}: named viewport`);

    for (const [, link] of html.matchAll(/<a\b([^>]*\bclass="project-image-link"[^>]*)>/g)) {
      assert.match(link, /\bhref="[^"]+"/, `${page}: ordinary image link survives without JavaScript`);
      assert.match(link, /\bdata-image-width="[1-9]\d*"/, `${page}: original image width`);
      assert.match(link, /\bdata-image-height="[1-9]\d*"/, `${page}: original image height`);
    }
  }
});

test("the self-hosted reading and display fonts are published with their licenses", () => {
  for (const name of ["gallant", "ibm-plex-sans-regular", "ibm-plex-sans-italic", "ibm-plex-sans-semibold"]) {
    const font = filesIn(output).find((file) => new RegExp(`/${name}\\.[^/]+\\.woff2$`).test(file));
    assert.ok(font, `bundled ${name} WOFF2 font`);
    assert.equal(readFileSync(font).toString("ascii", 0, 4), "wOF2");
  }
  assert.match(readFileSync(join(output, "fonts/gallant-LICENSE.txt"), "utf8"), /BSD 2-Clause License/);
  assert.match(readFileSync(join(output, "fonts/ibm-plex-sans-LICENSE.txt"), "utf8"), /SIL OPEN FONT LICENSE Version 1\.1/);
  for (const page of pages) {
    const html = readFileSync(page, "utf8");
    for (const name of ["gallant", "ibm-plex-sans-regular"]) {
      assert.match(html, new RegExp(`<link[^>]*rel="preload"[^>]*href="${base}_astro/${name}\\.[^"]+\\.woff2"[^>]*as="font"`),
        `${page}: preload the reading and display faces`);
    }
  }
});

test("page typography separates reading text from display headings", () => {
  const css = filesIn(output).filter((file) => file.endsWith(".css"))
    .map((file) => readFileSync(file, "utf8")).join("\n");
  assert.match(css, /--font-body:\s*["']?IBM Plex Sans/);
  assert.match(css, /--font-heading:\s*["']?Sun Gallant/);
  assert.match(css, /body\s*\{[^}]*font-family:\s*var\(--font-body\)/);
  assert.match(css, /h1(?:\s*,\s*h[1-6])+\s*\{[^}]*font-family:\s*var\(--font-heading\)/);
  assert.match(css, /code(?:\s*,\s*(?:kbd|pre|samp))+\s*\{[^}]*font-family:\s*var\(--font-code\)/);
});

test("the site keeps email contact and exposes top studio and background controls", () => {
  for (const page of pages) {
    const html = readFileSync(page, "utf8");
    const isHome = page === join(output, "index.html");
    assert.match(html, /href="mailto:fsmall90@gmail\.com"/);
    assert.match(html, /href="#background" data-open-background/);
    assert.match(html, /id="quick-music-toggle"/);
    assert.match(html, /id="quick-stage-toggle"/);
    assert.match(html, /<details id="background" class="shader-controls"[^>]*>/);
    assert.doesNotMatch(html, /<details id="background"[^>]*\bopen\b/);
    assert.match(html, /id="audio-off"[^>]*aria-pressed="true"/);
    assert.equal(html.includes("data-home-stage"), isHome, `${page}: home visualizer stage only on homepage`);
    assert.ok(
      html.indexOf('class="studio-deck"') < html.indexOf('class="site-header"'),
      `${page}: studio deck renders above the site header`,
    );
  }
});

test("writing pages link to their neighbours in the index order without wrapping at the ends", () => {
  const index = readFileSync(join(output, "writing/index.html"), "utf8");
  const slugs = [...index.matchAll(/href="[^"]*\/writing\/([^"/]+)\/"/g)].map((match) => match[1]);
  assert.ok(slugs.length > 1);
  for (const [position, slug] of slugs.entries()) {
    const html = readFileSync(join(output, "writing", slug, "index.html"), "utf8");
    const nav = html.match(/<nav class="writing-nav"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
    assert.ok(nav, `${slug}: end-of-post navigation`);
    const links = [...nav.matchAll(/href="([^"]+)" rel="(prev|next)"/g)];
    const expected = [];
    if (position > 0) expected.push([`${base}writing/${slugs[position - 1]}/`, "prev"]);
    if (position < slugs.length - 1) expected.push([`${base}writing/${slugs[position + 1]}/`, "next"]);
    assert.deepEqual(links.map((match) => [match[1], match[2]]), expected, slug);
  }
});

test("the four Nepal posts retain their dates, source links, and local photographs", () => {
  const posts = [
    ["2015-himalayan-earthquake", "2015-04-28", 10],
    ["high-up-in-the-hills", "2015-02-18", 16],
    ["swayambhunath", "2015-02-18", 9],
    ["down-the-rabbit-hole", "2015-02-10", 2],
  ];
  for (const [slug, date, count] of posts) {
    const html = readFileSync(join(output, "writing", slug, "index.html"), "utf8");
    assert.ok(html.includes(`<time datetime="${date}">`), `${slug}: original publication date`);
    assert.match(html, /href="https:\/\/nepalcando\.blogspot\.com\/2015\//);
    assert.match(html, /<aside class="archive-note" aria-label="[^"]+">/);
    const images = [...html.matchAll(/<img\b[^>]*>/g)].map((match) => match[0]);
    assert.equal(images.length, count, `${slug}: all original photos restored`);
    for (const image of images) {
      assert.ok(image.includes(`src="${base}_astro/`), `${slug}: locally hosted photo`);
      assert.match(image, /alt="[^"]+"/);
      assert.match(image, /width="\d+"/);
      assert.match(image, /height="\d+"/);
      assert.match(image, /loading="lazy"/);
    }
    assert.doesNotMatch(html, /href="[^"]*(?:youcaring|goo\.gl)/);
  }
});
