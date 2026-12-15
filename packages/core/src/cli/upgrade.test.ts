import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { TEMPLATE_FILES, addPages } from "./addPages.js";
import { run } from "./main.js";
import {
  NEW_SUFFIX,
  RECORD_FILE,
  hashOf,
  readRecord,
  recordAfterAdd,
  upgrade,
  type UpgradeResult,
} from "./upgrade.js";

const pkg = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const starterFile = join(pkg, "starter", "index.ts");

// The example app is the template: each test copies its files, so these
// tests never rebuild the shared templates folder other tests read.
const example = join(pkg, "..", "..", "examples", "next");

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const temp = () => {
  const d = mkdtempSync(join(tmpdir(), "evalkeeper-upgrade-"));
  dirs.push(d);
  return d;
};

/** A throwaway app with an @ alias and an app folder. */
function app(): string {
  const dir = temp();
  writeFileSync(
    join(dir, "tsconfig.json"),
    '{ "compilerOptions": { "paths": { "@/*": ["./*"] } } }',
  );
  mkdirSync(join(dir, "app"));
  return dir;
}

/** This release's templates, copied so a test can make the next one. */
function release(): string {
  const dir = join(temp(), "templates");
  for (const f of [...TEMPLATE_FILES.always, ...TEMPLATE_FILES.cron])
    cpSync(join(example, f), join(dir, f), { recursive: true });
  return dir;
}

const HUB = "app/evals/page.tsx";
const ACTIONS = "lib/evalkeeper/actions.ts";
const PATHS = "lib/evalkeeper/paths.ts";
const read = (dir: string, p: string) => readFileSync(join(dir, p), "utf8");
const change = (dir: string, p: string, line: string) => {
  writeFileSync(join(dir, p), `${read(dir, p)}${line}\n`);
};
const actionOf = (r: UpgradeResult, p: string) =>
  r.files.find((f) => f.path === p)?.action;

describe("evalkeeper upgrade", () => {
  it("replaces files the app never edited, and leaves edited ones with the new one beside them", () => {
    const dir = app();
    const v1 = release();
    addPages({ cwd: dir, templatesDir: v1, starterFile, version: "1.0.0" });
    expect(readRecord(dir, ".")?.version).toBe("1.0.0");

    // The app edits the hub; the next release changes the hub and actions.
    change(dir, HUB, "// mine");
    const v2 = release();
    change(v2, HUB, "// new hub");
    change(v2, ACTIONS, "// new actions");
    const r = upgrade({
      cwd: dir,
      templatesDir: v2,
      starterFile,
      version: "2.0.0",
    });

    expect(r.from).toBe("1.0.0");
    expect(actionOf(r, ACTIONS)).toBe("updated");
    expect(read(dir, ACTIONS)).toContain("// new actions");
    expect(actionOf(r, HUB)).toBe("review");
    expect(read(dir, HUB)).toContain("// mine");
    expect(read(dir, HUB)).not.toContain("// new hub");
    expect(read(dir, HUB + NEW_SUFFIX)).toContain("// new hub");
    expect(actionOf(r, PATHS)).toBe("current");
    // The wiring module and the app's components are never its business.
    expect(r.files.map((f) => f.path)).not.toContain("lib/evalkeeper/index.ts");
    expect(r.files.map((f) => f.path)).not.toContain(
      "lib/evalkeeper/appComponents.tsx",
    );
    expect(readRecord(dir, ".")?.version).toBe("2.0.0");
  });

  it("keeps an edited file quietly when its template hasn't changed since", () => {
    const dir = app();
    const v1 = release();
    addPages({ cwd: dir, templatesDir: v1, starterFile, version: "1.0.0" });
    const v2 = release();
    change(v2, HUB, "// new hub");
    upgrade({ cwd: dir, templatesDir: v2, starterFile, version: "2.0.0" });
    // A person merged by hand, keeping an edit; the next release leaves the hub be.
    writeFileSync(join(dir, HUB), `${read(v2, HUB)}// merged\n`);
    rmSync(join(dir, HUB + NEW_SUFFIX), { force: true });
    const r = upgrade({
      cwd: dir,
      templatesDir: v2,
      starterFile,
      version: "3.0.0",
    });
    expect(actionOf(r, HUB)).toBe("kept");
    expect(existsSync(join(dir, HUB + NEW_SUFFIX))).toBe(false);
  });

  it("clears a leftover new file once the app's copy matches", () => {
    const dir = app();
    const v1 = release();
    addPages({ cwd: dir, templatesDir: v1, starterFile, version: "1.0.0" });
    change(dir, HUB, "// mine");
    const v2 = release();
    change(v2, HUB, "// new hub");
    upgrade({ cwd: dir, templatesDir: v2, starterFile, version: "2.0.0" });
    // Taken as it is.
    writeFileSync(join(dir, HUB), read(dir, HUB + NEW_SUFFIX));
    const r = upgrade({
      cwd: dir,
      templatesDir: v2,
      starterFile,
      version: "2.0.0",
    });
    expect(actionOf(r, HUB)).toBe("current");
    expect(existsSync(join(dir, HUB + NEW_SUFFIX))).toBe(false);
  });

  it("adds new files, respects deleted ones, and lists retired ones", () => {
    const dir = app();
    const v1 = release();
    const extra = "components/evalkeeper/Old.tsx";
    writeFileSync(join(v1, extra), "export const Old = 1;\n");
    addPages({ cwd: dir, templatesDir: v1, starterFile, version: "1.0.0" });
    rmSync(join(dir, ACTIONS));

    const v2 = release();
    const added = "components/evalkeeper/New.tsx";
    writeFileSync(join(v2, added), "export const New = 1;\n");
    const r = upgrade({
      cwd: dir,
      templatesDir: v2,
      starterFile,
      version: "2.0.0",
    });
    expect(actionOf(r, added)).toBe("added");
    expect(read(dir, added)).toContain("New");
    expect(actionOf(r, ACTIONS)).toBe("removed");
    expect(existsSync(join(dir, ACTIONS))).toBe(false);
    expect(actionOf(r, extra)).toBe("retired");
    // Left for a person to delete, and no longer tracked.
    expect(existsSync(join(dir, extra))).toBe(true);
    expect(readRecord(dir, ".")?.files[extra]).toBeUndefined();
  });

  it("with no record, overwrites nothing that differs", () => {
    const dir = app();
    const v1 = release();
    addPages({ cwd: dir, templatesDir: v1, starterFile }); // no version: no record
    expect(readRecord(dir, ".")).toBeNull();
    const before = read(dir, ACTIONS);
    const v2 = release();
    change(v2, ACTIONS, "// new actions");
    rmSync(join(dir, HUB));
    const r = upgrade({
      cwd: dir,
      templatesDir: v2,
      starterFile,
      version: "2.0.0",
    });
    expect(r.from).toBeNull();
    // It can't tell an old copy from an edited one, so it asks.
    expect(actionOf(r, ACTIONS)).toBe("review");
    expect(read(dir, ACTIONS)).toBe(before);
    expect(actionOf(r, PATHS)).toBe("current");
    // Nothing says the app wanted it.
    expect(actionOf(r, HUB)).toBe("missing");
    expect(existsSync(join(dir, HUB))).toBe(false);
    expect(readRecord(dir, ".")?.files[ACTIONS]).toBe(
      hashOf(read(dir, ACTIONS + NEW_SUFFIX)),
    );
  });

  it("follows the base and choices the record keeps", () => {
    const dir = app();
    const v1 = release();
    addPages({
      cwd: dir,
      templatesDir: v1,
      starterFile,
      version: "1.0.0",
      base: "admin/evals",
      only: ["hub"],
      cron: false,
    });
    const r = upgrade({
      cwd: dir,
      templatesDir: release(),
      starterFile,
      version: "2.0.0",
    });
    expect(r.base).toBe("admin/evals");
    expect(r.files.map((f) => f.path)).toEqual(["app/admin/evals/page.tsx"]);
    expect(actionOf(r, "app/admin/evals/page.tsx")).toBe("current");
  });

  it("writes nothing on a dry run", () => {
    const dir = app();
    const v1 = release();
    addPages({ cwd: dir, templatesDir: v1, starterFile, version: "1.0.0" });
    const v2 = release();
    change(v2, ACTIONS, "// new actions");
    const r = upgrade({
      cwd: dir,
      templatesDir: v2,
      starterFile,
      version: "2.0.0",
      dryRun: true,
    });
    expect(actionOf(r, ACTIONS)).toBe("updated");
    expect(read(dir, ACTIONS)).not.toContain("// new actions");
    expect(readRecord(dir, ".")?.version).toBe("1.0.0");
  });

  it("refuses a record it can't read", () => {
    const dir = app();
    mkdirSync(join(dir, "lib/evalkeeper"), { recursive: true });
    writeFileSync(join(dir, RECORD_FILE), '{ "nope": true }');
    expect(() => readRecord(dir, ".")).toThrow(/isn't an Evalkeeper record/);
  });
});

describe("the record add pages keeps", () => {
  const files = [
    { path: "a.ts", action: "write" as const, contents: "a" },
    { path: "b.ts", action: "skip" as const, contents: "b" },
    {
      path: "lib/evalkeeper/index.ts",
      action: "write" as const,
      contents: "i",
    },
  ];
  const added = {
    version: "1.0.0",
    base: "evals",
    alias: "@",
    root: ".",
    cron: true,
    files,
  };

  it("records what it wrote, not what it skipped or the wiring", () => {
    expect(recordAfterAdd(null, added).files).toEqual({ "a.ts": hashOf("a") });
  });

  it("adds to an earlier --only choice, and everything stays everything", () => {
    const first = recordAfterAdd(null, { ...added, only: ["hub"] });
    expect(recordAfterAdd(first, { ...added, only: ["rate"] }).only).toEqual([
      "hub",
      "rate",
    ]);
    const all = recordAfterAdd(null, added);
    expect(recordAfterAdd(all, { ...added, only: ["rate"] }).only).toBe(
      undefined,
    );
  });
});

describe("the upgrade command", () => {
  /** The package as it ships, with its templates copied privately. */
  function packageCopy(): string {
    const dir = dirname(release());
    cpSync(join(pkg, "starter"), join(dir, "starter"), { recursive: true });
    cpSync(join(pkg, "package.json"), join(dir, "package.json"));
    return dir;
  }

  function cli(cwd: string, ...argv: string[]) {
    const out: string[] = [];
    const err: string[] = [];
    const code = run(argv, {
      cwd,
      pkgDir: packageCopy(),
      log: (l) => out.push(l),
      error: (l) => err.push(l),
    });
    return { code, out: out.join("\n"), err: err.join("\n") };
  }

  it("says what it did and what's next", () => {
    const dir = app();
    expect(cli(dir, "add", "pages").code).toBe(0);
    expect(existsSync(join(dir, RECORD_FILE))).toBe(true);
    change(dir, ACTIONS, "// mine");
    const r = cli(dir, "upgrade");
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/already current/);
    expect(r.out).toContain("migration");
    expect(r.out).toContain("Commit lib/evalkeeper/evalkeeper-files.json");
  });

  it("asks for the base when it finds no pages", () => {
    const r = cli(app(), "upgrade");
    expect(r.code).toBe(1);
    expect(r.err).toMatch(/--base/);
  });
});
