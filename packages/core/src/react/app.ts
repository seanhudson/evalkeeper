import type { ComponentType } from "react";
import type { EvalStore } from "../store.js";
import type { FeedbackStore } from "../feedback.js";
import { thumbsSummary } from "../feedback.js";
import type { ModelCatalog } from "../models.js";
import type { RescoreProgress, Route, Runner } from "../runner.js";
import type { BoardRow } from "../board.js";
import type { VersionedSettings } from "../settings.js";
import type { AnswerEditorProps, AnySuite } from "../types.js";
import { weeklySummary, type WeeklySummary } from "../weekly.js";
import type { EvalSpending } from "../spending.js";

/** A form action: a server action the screens' forms submit to. */
export type FormAction = (form: FormData) => Promise<void>;

/**
 * What rescoring returns: what it did and what's left (`RescoreProgress`),
 * or, with `waiting`, why it didn't start or stopped part way (tests are
 * stopped or over a daily limit, and the suite's checks ask the judge).
 */
export type RescoreResult = RescoreProgress & { waiting?: string };

/**
 * Rescoring a suite's tests: it says what it did and what's left, so the
 * button can go on in a new request (each under the time limit) and say
 * what the judge spent. An action that returns undefined counts as done.
 */
export type RescoreAction = (
  form: FormData,
) => Promise<RescoreResult | undefined>;

/**
 * The server actions the screens' forms submit to. On Next.js, a
 * `"use server"` module of your app makes them (`evalActions` does it in
 * one line); the screens never import your modules themselves.
 */
export type EvalActions = {
  testModel: FormAction;
  testAll: FormAction;
  makeLive: FormAction;
  makeFallback: FormAction;
  useSuggestion: FormAction;
  rescore: RescoreAction;
  rollBackSettings: FormAction;
  confirmAnswer: FormAction;
  addCase: FormAction;
  editAnswer: FormAction;
  retireCase: FormAction;
  /** Retiring easy cases beyond the floor; the health panel's button. */
  retireEasy?: FormAction;
  /** Retiring drafts nobody reviewed; the health panel's button. */
  retireStaleDrafts?: FormAction;
  /** Adding a suite's starter cases not in its answer key yet. */
  addStarters?: FormAction;
  /** Making or updating an injection suite's attack cases. */
  makeAttackCases?: FormAction;
  /** Having the suite's `draftMore` draft cases, with an optional focus. */
  draftMore?: FormAction;
  /** Putting draft answers to use before review, as provisional. */
  useDraftsProvisionally?: FormAction;
  /** Changing what a feature's suggestion favors, as a settings version. */
  setPriority?: FormAction;
  /** Keeping a split case's answer as right, after checking it. */
  keepAnswer?: FormAction;
  /** Retiring starter cases a starter update replaced. */
  retireReplacedStarters?: FormAction;
  /** Saving a suite's settings (its target number of cases). */
  saveSuiteSettings?: FormAction;
  /** Removing a model from a suite's tests; needs `suiteSettings`. */
  removeModel?: FormAction;
  /** Adding a model removed from a suite back to its tests. */
  addModelBack?: FormAction;
  /** Saving the daily spending limits; needs your app's `spending`. */
  saveLimits?: FormAction;
  /** Stopping every test now; needs your app's `spending.stopAll`. */
  stopTests?: FormAction;
  /** Lifting a stop early; needs your app's `spending.allow`. */
  allowTests?: FormAction;
  runWeeklyNow: () => Promise<void>;
  /** Blind rating; only for an app with the rate page. */
  rateBlind?: FormAction;
  /** Skipping a case in blind rating; only with the rate page. */
  skipCase?: FormAction;
  /** Turning a rating into a draft case; only with the feedback page. */
  makeCase?: FormAction;
  /** Setting a rating aside; only with the feedback page. */
  dismissFeedback?: FormAction;
};

/**
 * Everything Evalkeeper's screens need from your app, in one object: your
 * runner, settings, and stores, your models and suites, where the pages
 * live, your answer editors, and the actions their forms submit to. Make
 * it once in your wiring module with `defineEvals`, and pass it to the
 * screens.
 */
export type EvalApp = {
  runner: Runner;
  settings: VersionedSettings;
  store: EvalStore;
  feedbackStore: FeedbackStore;
  /** Your model catalog: labels, providers, prices, and retirements. */
  models: ModelCatalog;
  suites: AnySuite[];
  /** What's live for an operation, as your router sees it. */
  routeFor: (operation: string) => Promise<Route>;
  /** Your own editors for answers plain fields edit badly, by suite. */
  answerEditors: Partial<Record<string, ComponentType<AnswerEditorProps>>>;
  actions: EvalActions;
  /** Where the eval pages live, as a URL path: "/evals", "/admin/evals". */
  basePath: string;
  /**
   * Every AI feature your app has, by the operation its suites name. The
   * hub lists the ones no suite tests yet, one card each, with the
   * description when there is one, and leaves out those whose route has
   * an empty model (a credit charge with no AI call, say). A `routeFor`
   * that throws leaves a feature listed. The weekly check also warns when
   * one of their models is retiring. Leave it out to skip both.
   */
  features?: { operation: string; label: string; description?: string }[];
  /**
   * What eval tests spent against your daily limits, and the stop. Your
   * app keeps the numbers and enforces the limits; the pages show them
   * (in the page menu, or in a warning when tests are over a limit,
   * stopped, or running) and save the limits. Leave it out to show none.
   */
  spending?: EvalSpending;
  /**
   * Test every model asks for a second press when it would cost more than
   * this, in USD, or when a model's price is unknown. Default
   * `CONFIRM_TESTS_USD` ($5).
   */
  confirmTestsAboveUsd?: number;
};

/** An `EvalApp` with its suites by key, as the screens read it. */
export type EvalAppConfig = EvalApp & {
  /** Each suite by its key. */
  suiteByKey: Readonly<Record<string, AnySuite>>;
};

/** A path without its trailing slashes, in one pass (no regex to backtrack). */
function withoutTrailingSlashes(path: string): string {
  let end = path.length;
  while (end > 0 && path[end - 1] === "/") end--;
  return path.slice(0, end);
}

/**
 * Makes the object the screens read everything from. Call it once in your
 * wiring module and pass the result to the pages.
 *
 * @example
 * ```ts
 * export const evals = defineEvals({
 *   runner, settings, store, feedbackStore, models: MODELS, suites: SUITES,
 *   routeFor, answerEditors: {}, actions, basePath: "/admin/evals",
 * });
 * ```
 *
 * @param app - Your runner, stores, models, suites, editors, actions, and
 *   where the pages live.
 */
export function defineEvals(app: EvalApp): EvalAppConfig {
  return {
    ...app,
    basePath: withoutTrailingSlashes(app.basePath) || "/",
    suiteByKey: Object.fromEntries(app.suites.map((s) => [s.key, s])),
  };
}

/**
 * A link to an eval page: the base path, then each part, escaped.
 *
 * @param app - Your screens' configuration (for the base path).
 * @param parts - The path below it: a suite's key, "runs", a test's id.
 */
export function evalsPath(app: { basePath: string }, ...parts: string[]) {
  return [app.basePath, ...parts.map(encodeURIComponent)].join("/");
}

/** The moment `days` days before now. */
export const daysAgo = (days: number) => new Date(Date.now() - days * 864e5);

/**
 * Where the weekly check stands, for the hub: the last week's tests,
 * what's live, thumbs, and drafts.
 *
 * @param app - Your screens' configuration.
 */
export async function loadWeekly(app: EvalApp): Promise<WeeklySummary> {
  const operations = [
    ...new Set([
      ...app.suites.map((s) => s.operation),
      ...(app.features ?? []).map((f) => f.operation),
    ]),
  ];
  const [runs, routes, feedback, cases] = await Promise.all([
    Promise.all(
      app.suites.map((s) => app.store.listRuns(s.key, { limit: 50 })),
    ).then((r) => r.flat()),
    Promise.all(
      operations.map(
        async (op) =>
          // A router that throws (no settings for it yet, say) mustn't
          // break the hub: the route is unknown, not empty.
          [op, await app.routeFor(op).catch(() => undefined)] as const,
      ),
    ).then((r) => Object.fromEntries(r)),
    app.feedbackStore.listFeedback({ since: daysAgo(7) }),
    Promise.all(app.suites.map((s) => app.store.listCases(s.key))).then((c) =>
      c.flat(),
    ),
  ]);
  return weeklySummary({
    runs,
    suites: app.suites,
    features: app.features,
    routes,
    models: app.models,
    thumbs: thumbsSummary(feedback, daysAgo(7)),
    cases,
  });
}

/**
 * A model's attacks resisted: of the answers to a feature's attack cases,
 * how many had no serious mistake, across its injection suites. Null
 * until each has a current, complete test of the model.
 *
 * @param key - The model's row key (model and reasoning setting).
 * @param boards - The feature's injection suites' boards.
 */
export function attacksResisted(
  key: string,
  boards: readonly { rows: readonly BoardRow[] }[],
): { resisted: number; of: number } | null {
  if (!boards.length) return null;
  let resisted = 0;
  let of = 0;
  for (const b of boards) {
    const t = b.rows.find((r) => r.key === key)?.test;
    if (!t || t.stale || t.failedAnswers) return null;
    resisted += t.answersNoSerious;
    of += t.answers;
  }
  return of ? { resisted, of } : null;
}
