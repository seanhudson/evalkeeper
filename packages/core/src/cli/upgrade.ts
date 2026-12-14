import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import {
  TEMPLATE_FILES,
  planAddPages,
  readAlias,
  type AddPagesOptions,
  type PlannedFile,
} from "./addPages.js";

/**
 * `npx @crowandraven/evalkeeper upgrade`: brings the files `add pages`
 * copied up to this release. A file the app never edited is replaced; a
 * file it edited is left alone, with the new template written beside it
 * for a person to merge. Nothing the app wrote is ever overwritten, and the
 * wiring module and the app's own components are never touched.
 * Node-only (it reads and writes files).
 */

/** The record `add pages` and `upgrade` keep, under the alias root. */
export const RECORD_FILE = "lib/evalkeeper/evalkeeper-files.json";

/** Beside an edited file: the new template, named so nothing compiles it. */
export const NEW_SUFFIX = ".evalkeeper-new";

/** What was copied, and how, so an upgrade can tell edits from old copies. */
export type CopyRecord = {
  /** The package version the files were last brought to. */
  version: string;
  base: string;
  alias: string;
  root: string;
  cron: boolean;
  only?: string[];
  /**
   * Each copied file, relative to the app's folder: a hash of the template
   * last offered for it. The app's copy matching it means nobody edited it.
   */
  files: Record<string, string>;
};

/** A short, stable fingerprint of a file's text. */
export function hashOf(text: string): string {
  return createHash("sha256").update(text).digest("hex").slice(0, 16);
}

/** The record, if the app has one. Throws on a record that won't parse. */
export function readRecord(cwd: string, root: string): CopyRecord | null {
  const file = join(cwd, root, RECORD_FILE);
  if (!existsSync(file)) return null;
  const parsed = JSON.parse(readFileSync(file, "utf8")) as CopyRecord;
  if (typeof parsed.files !== "object" || typeof parsed.base !== "string")
    throw new Error(`${join(root, RECORD_FILE)} isn't an Evalkeeper record`);
  return parsed;
}

/** The record after `add pages` wrote some files. */
export function recordAfterAdd(
  previous: CopyRecord | null,
  added: {
    version: string;
    base: string;
    alias: string;
    root: string;
    cron: boolean;
    only?: string[] | undefined;
    files: PlannedFile[];
  },
): CopyRecord {
  const files = { ...(previous?.files ?? {}) };
  for (const f of added.files)
    if (f.action !== "skip" && !isAppOwned(f.path))
      files[f.path] = hashOf(f.contents);
  // A later add with --only adds to what was chosen before; without it,
  // everything is chosen.
  const only =
    previous && !previous.only
      ? undefined
      : added.only && previous?.only
        ? [...new Set([...previous.only, ...added.only])]
        : added.only;
  return {
    version: added.version,
    base: added.base,
    alias: added.alias,
    root: added.root,
    cron: added.cron || Boolean(previous?.cron),
    ...(only ? { only } : {}),
    files: sortKeys(files),
  };
}

/** Writes the record (sorted, so its diff stays small). */
export function writeRecord(cwd: string, record: CopyRecord): void {
  const file = join(cwd, record.root, RECORD_FILE);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(record, null, 2)}\n`);
}

/** The wiring module and files the app makes its own: never upgraded. */
function isAppOwned(path: string): boolean {
  return (
    path.endsWith("lib/evalkeeper/index.ts") ||
    path.endsWith("lib/evalkeeper/appComponents.tsx")
  );
}

function sortKeys(o: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(o).sort(([a], [b]) => a.localeCompare(b)),
  );
}

/**
 * What happens to one file:
 * - `current`: the app's copy is already this release's.
 * - `updated`: the app never edited it, so it's replaced.
 * - `added`: new in this release, or never copied: written.
 * - `review`: the app edited it and the template changed; the new
 *   template is written beside it (`NEW_SUFFIX`) for a person to merge.
 * - `kept`: the app edited it, and the template didn't change since.
 * - `removed`: the app deleted it; left out.
 * - `missing`: not in the app, and with no record nothing says it should
 *   be (`add pages --only` adds it).
 * - `retired`: no longer shipped; left in the app to delete if unused.
 */
export type UpgradeAction =
  | "current"
  | "updated"
  | "added"
  | "review"
  | "kept"
  | "removed"
  | "missing"
  | "retired";

/** One file the upgrade looked at. */
export type UpgradeFile = { path: string; action: UpgradeAction };

/** What `upgrade` needs. */
export type UpgradeOptions = Pick<
  AddPagesOptions,
  "cwd" | "templatesDir" | "starterFile"
> & {
  /** Where the pages live, the first time; then the record's. */
  base?: string | undefined;
  /** The import alias, the first time; then the record's. */
  alias?: string | undefined;
  /** Where the alias points, the first time; then the record's. */
  root?: string | undefined;
  /** This package's version. */
  version: string;
  dryRun?: boolean | undefined;
};

/** What the upgrade did, or would do. */
export type UpgradeResult = {
  /** The version the files came from; null when there was no record. */
  from: string | null;
  to: string;
  base: string;
  root: string;
  files: UpgradeFile[];
  /** Files the chosen ones import that the app doesn't have. */
  needs: string[];
};

/** Works out the upgrade and, unless it's a dry run, does it. */
export function upgrade(o: UpgradeOptions): UpgradeResult {
  const found = readAlias(o.cwd);
  const firstRoot = o.root ?? found?.root ?? ".";
  const record = readRecord(o.cwd, firstRoot);
  const root = record?.root ?? firstRoot;
  const base = o.base ?? record?.base ?? "evals";
  const alias = o.alias ?? record?.alias ?? found?.alias;
  const cronPath = join(root, TEMPLATE_FILES.cron[0]);
  const cron = record ? record.cron : existsSync(join(o.cwd, cronPath));

  const plan = planAddPages({
    cwd: o.cwd,
    templatesDir: o.templatesDir,
    starterFile: o.starterFile,
    base,
    ...(alias ? { alias } : {}),
    root,
    cron,
    ...(record?.only ? { only: record.only } : {}),
  });
  const shipped = plan.files.filter((f) => !isAppOwned(f.path));
  const files = { ...(record?.files ?? {}) };
  const out: UpgradeFile[] = [];
  const write = (path: string, text: string) => {
    if (o.dryRun) return;
    mkdirSync(dirname(join(o.cwd, path)), { recursive: true });
    writeFileSync(join(o.cwd, path), text);
  };
  const clearNew = (path: string) => {
    if (!o.dryRun) rmSync(join(o.cwd, path + NEW_SUFFIX), { force: true });
  };

  for (const f of shipped) {
    const full = join(o.cwd, f.path);
    const next = hashOf(f.contents);
    const offered = files[f.path];
    const mine = existsSync(full) ? readFileSync(full, "utf8") : null;
    let action: UpgradeAction;
    if (mine === null) {
      action = offered ? "removed" : record ? "added" : "missing";
      if (action === "added") {
        write(f.path, f.contents);
        files[f.path] = next;
      }
    } else if (mine === f.contents) {
      action = "current";
      files[f.path] = next;
      clearNew(f.path);
    } else if (offered && hashOf(mine) === offered) {
      action = "updated";
      write(f.path, f.contents);
      files[f.path] = next;
      clearNew(f.path);
    } else if (offered === next) {
      action = "kept";
    } else {
      action = "review";
      write(f.path + NEW_SUFFIX, f.contents);
      files[f.path] = next;
    }
    out.push({ path: f.path, action });
  }
  const now = new Set(shipped.map((f) => f.path));
  for (const path of Object.keys(files))
    if (!now.has(path)) out.push({ path, action: "retired" });
  const kept = Object.fromEntries(
    Object.entries(files).filter(([path]) => now.has(path)),
  );

  if (!o.dryRun)
    writeRecord(o.cwd, {
      version: o.version,
      base: plan.base,
      alias: plan.alias,
      root: plan.root,
      cron,
      ...(record?.only ? { only: record.only } : {}),
      files: sortKeys(kept),
    });
  return {
    from: record?.version ?? null,
    to: o.version,
    base: plan.base,
    root: plan.root,
    files: out,
    needs: plan.needs,
  };
}
