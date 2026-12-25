import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

/**
 * Project rules from the PRD, checked automatically with Node's built-in test runner (no dependencies).
 * Run with: npm test
 */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const read = (relative) => readFileSync(join(ROOT, relative), "utf8");

/** Every file under a folder (relative paths), skipping tooling folders. */
function walk(relativeDir) {
  const dir = join(ROOT, relativeDir);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    if (["node_modules", ".git"].includes(name)) return [];
    const relative = join(relativeDir, name);
    return statSync(join(ROOT, relative)).isDirectory() ? walk(relative) : [relative];
  });
}

const shipped = (extensions) => [...walk("js"), ...walk("css"), "index.html"].filter((f) => extensions.includes(extname(f)));

// The five directives of PRD section 5.4, in the PRD's order.
const REQUIRED_CSP = ["default-src 'self'", "script-src 'self'", "worker-src 'self'", "style-src 'self'", "media-src 'self' blob:"];
// Budgets from PRD section 5.1 (gzipped bytes).
const BUDGET_JS_GZ = 100 * 1024;
const BUDGET_CSS_GZ = 25 * 1024;

describe("repository structure (PRD section 4.3)", () => {
  for (const dir of ["css", "js", "js/store", "js/audio", "js/ai", "js/storage", "js/components", "js/workers", "tests/unit", "tests/e2e", "docs", "evidence"]) {
    test(`has the ${dir}/ folder`, () => assert.ok(existsSync(join(ROOT, dir)) && statSync(join(ROOT, dir)).isDirectory()));
  }
  for (const file of ["index.html", "js/main.js", "README.md", "package.json", ".gitignore", "docs/AUDIO-CREDITS.md", ".github/pull_request_template.md"]) {
    test(`has ${file}`, () => assert.ok(existsSync(join(ROOT, file))));
  }
  test("ignores node_modules in Git", () => assert.match(read(".gitignore"), /^node_modules\/?$/m));
});

describe("zero runtime dependencies (PRD section 4.1)", () => {
  const pkg = JSON.parse(read("package.json"));
  test("package.json lists no dependencies", () => assert.equal(Object.keys(pkg.dependencies ?? {}).length, 0));
  test("dev dependencies are limited to the tools the PRD allows (Playwright)", () => {
    // Adding anything else (a linter, a test framework, a bundler) needs the mentor's approval first, so this test fails on purpose.
    const allowed = new Set(["@playwright/test"]);
    const extra = Object.keys(pkg.devDependencies ?? {}).filter((name) => !allowed.has(name));
    assert.deepEqual(extra, []);
  });
  test("is not a TypeScript project", () => {
    assert.deepEqual([...walk("js"), ...walk("tests")].filter((f) => /\.tsx?$/.test(f)), []);
  });
});

describe("Content Security Policy (PRD section 5.4)", () => {
  const html = read("index.html");
  const meta = html.match(/<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]*)"/i);
  test("index.html carries the policy as a meta tag", () => assert.ok(meta, "CSP meta tag not found"));
  test("the policy is exactly the PRD's five directives", () => {
    const directives = meta[1].split(";").map((d) => d.trim()).filter(Boolean);
    assert.deepEqual(directives, REQUIRED_CSP);
  });
  test("the policy comes before the first script", () => {
    assert.ok(html.indexOf("Content-Security-Policy") < html.indexOf("<script"));
  });
});

describe("page shell basics", () => {
  const html = read("index.html");
  test("declares a language, a viewport and a title", () => {
    assert.match(html, /<html[^>]*\slang="[a-z-]+"/i);
    assert.match(html, /<meta\s+name="viewport"/i);
    assert.match(html, /<title>[^<]+<\/title>/i);
  });
  test("has no inline scripts, inline styles or inline event handlers", () => {
    assert.doesNotMatch(html, /<script(?![^>]*\ssrc=)[^>]*>/i, "inline <script> found");
    assert.doesNotMatch(html, /<style[\s>]/i, "<style> element found");
    assert.doesNotMatch(html, /\sstyle\s*=/i, "style attribute found");
    assert.doesNotMatch(html, /\son[a-z]+\s*=/i, "inline event handler found");
  });
  test("loads scripts only as modules from local files that exist", () => {
    const scripts = [...html.matchAll(/<script\b([^>]*)>/gi)].map((m) => m[1]);
    assert.ok(scripts.length > 0, "no script tag");
    for (const attrs of scripts) {
      assert.match(attrs, /type="module"/);
      const src = attrs.match(/src="([^"]+)"/)[1];
      assert.ok(existsSync(join(ROOT, src)), `${src} does not exist`);
    }
  });
  test("uses relative paths only, so it works under /repo-name/ on GitHub Pages", () => {
    const urls = [...html.matchAll(/\s(?:src|href)="([^"]+)"/gi)].map((m) => m[1]);
    for (const url of urls) assert.doesNotMatch(url, /^(\/|https?:)/, `${url} is not a relative path`);
  });
});

describe("privacy and security rules (PRD sections 4.1 and 5.4)", () => {
  test("no third-party URLs in shipped files", () => {
    const offenders = shipped([".html", ".css", ".js"]).filter((f) => /https?:\/\//i.test(read(f)));
    assert.deepEqual(offenders, []);
  });
  test("no unsafe HTML or code execution in the JavaScript", () => {
    const patterns = [/\.innerHTML\s*=/, /\.outerHTML\s*=/, /insertAdjacentHTML\s*\(/, /\beval\s*\(/, /new\s+Function\s*\(/, /document\.write\s*\(/];
    for (const file of walk("js").filter((f) => f.endsWith(".js"))) {
      const code = read(file);
      for (const pattern of patterns) assert.doesNotMatch(code, pattern, `${file} matches ${pattern}`);
    }
  });
});

describe("size budgets (PRD section 5.1)", () => {
  const gzipped = (files) => files.reduce((total, f) => total + gzipSync(readFileSync(join(ROOT, f))).length, 0);
  test("JavaScript stays within 100 KB gzipped", () => assert.ok(gzipped(walk("js").filter((f) => f.endsWith(".js"))) <= BUDGET_JS_GZ));
  test("CSS stays within 25 KB gzipped", () => assert.ok(gzipped(walk("css").filter((f) => f.endsWith(".css"))) <= BUDGET_CSS_GZ));
});
