import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { WeeklySummary } from "../weekly.js";
import type { EvalAppConfig } from "./app.js";
import type { HubData } from "./HubSections.js";
import { NoEvalYet } from "./HubSections.js";
import { WeeklyCheck } from "./WeeklyCheck.js";

// Trust boundary: the sections read only what each test sets.
const app = {
  basePath: "/evals",
  suites: [{ key: "triage", operation: "triage", label: "Triage" }],
  features: [
    { operation: "triage", label: "Triage" },
    { operation: "search", label: "Search" },
    { operation: "charge", label: "Charge" },
  ],
  actions: { runWeeklyNow: async () => {} },
} as unknown as EvalAppConfig;

const weekly: WeeklySummary = {
  lastAt: new Date("2026-12-14T12:00:00Z"),
  costUsd: 0.4,
  running: 0,
  drift: [],
  failed: [],
  retiring: [
    {
      operation: "triage",
      suite: "triage",
      label: "Triage",
      model: "Old",
      role: "live",
      when: "January 2027",
      days: 30,
    },
    {
      operation: "search",
      suite: null,
      label: "Search",
      model: "Old",
      role: "fallback",
      when: "January 2027",
      days: 30,
    },
  ],
  thumbs: [],
  drafted: [],
  noModel: ["charge"],
  clear: false,
};

describe("the weekly check's retiring models", () => {
  it("links a suite's feature to its page, and says when there's no eval", () => {
    const page = renderToStaticMarkup(
      <WeeklyCheck app={app} weekly={weekly} />,
    );
    expect(page).toContain('href="/evals/triage"');
    expect(page).toContain("Pick another on its suite page.");
    expect(page).toContain("the fallback model for");
    expect(page).not.toContain('href="/evals/search"');
    expect(page).toContain(
      "It has no eval, so pick another where your app sets its models.",
    );
  });
});

describe("No eval yet", () => {
  it("leaves out features with a suite and features that run no model", () => {
    const page = renderToStaticMarkup(
      <NoEvalYet data={{ app, weekly } as unknown as HubData} />,
    );
    expect(page).toContain("Search");
    expect(page).not.toContain("Charge");
    expect(page).not.toContain("Triage");
  });
});
