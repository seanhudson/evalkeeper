# Roadmap

What's coming, in plain words. There are no dates: each item ships when
it's ready, in its own release, and [What changed](../CHANGELOG.md) says
when it lands. Have a need that isn't here? [Open an
issue](https://github.com/seanhudson/evalkeeper/issues).

## Next

Already planned, and the next to be built:

- **One command to add it, one to upgrade.** `init` looks at your app
  (its AI features, eval data, and model router) and sets Evalkeeper up
  around them. `upgrade` brings an app to a new release: the tables, the
  generated files, and a list of what changed.
- **Code as the fallback,** the last of what apps already using it
  built for themselves; the rest shipped in 0.12.0.
- **A test that survives a deploy.** A deploy still ends a running test.
  Testing again reuses every answer already given, so it costs only the
  rest, but the test should carry on by itself.
  ([#143](https://github.com/seanhudson/evalkeeper/issues/143))
- **AI gateway support,** optional, in the AI SDK entry point. Test
  models from many providers with one key, through Vercel's AI Gateway,
  OpenRouter, or another gateway. A command checks your
  [catalog](models.md)'s prices against the gateway's and writes the
  differences for you to review; the weekly check warns when a price is
  old or a model you use leaves the gateway's list, so you can look for
  its retirement date.
- **A live demo,** so you can press every button before installing
  anything.
- **Docs for every release,** so you read the docs for the version
  you're on.

## Later

Ideas worth building, each borrowed from a tool that does it well:

- **Stores for Drizzle and plain Postgres,** and Prisma 7.
- **More than one run per case.** Models don't give the same answer
  every time, so one run per case can't show how reliable a model is.
  Choose how many times each case runs (the run number goes in the
  reuse key, so a retest asks again). The board then shows how often a
  model passes every run beside how often it passes at least one, and
  flags cases a model passes only some of the time. The weekly drift
  check can then tell a real change from chance, and the injection
  suite can say whether a model resisted an attack every time, not
  once. Before it reports a drop, the drift check tests again, and
  grades with a second judge where a judge grades, and reports the drop
  only if it holds. (τ-bench's pass^k; Airbnb's rule that a change
  counts only if it survives a judge swap)
- **What changed between two tests.** Most answers often come back word
  for word the same, so a score change can only come from the ones that
  differ. Comparing two tests says how many answers are identical and
  lists only the cases whose answers changed, with their grades side by
  side. A two-point drop across three changed cases reads very
  differently from one across fifty. (Airbnb, where over half of the
  answers were identical from one candidate to the next)
- **Judge agreement.** Run the meaning judge over confirmed answers and
  see how often it agrees, so you know whether a judge-graded score can
  be trusted. Report it as two rates: the share of real failures the
  judge catches, and the share of real passes it lets through. Overall
  agreement hides a judge that passes everything when failures are
  rare. Tune the judge on some confirmed answers and report on others.
  For decision suites, choose the probability cutoff from confirmed
  cases instead of leaving it at 0.5. Also check whether the judge gives
  the same grade twice: the judge's cache keeps its first verdict, which
  makes grades repeatable but hides a judge that would change its mind.
  Grade a sample of confirmed answers a few times without the cache and
  flag cases where the verdict flips, so their judge-graded scores
  aren't trusted. (Phoenix, LangSmith's Align Evals, the AI Evals course
  by Hamel Husain and Shreya Shankar, Airbnb's judge-sensitive cases)
- **Checks for the checks.** Grade every confirmed answer with its own
  suite's checks, and an empty answer too. The confirmed answer must
  pass and the empty one must fail, so a broken check (a format rule the
  answer key breaks, a check that passes anything) shows up before it
  marks every model down. Grader tests already do this for ready-made
  suites, on fixed outputs; this does it for every suite, on its own
  answer key. (SWE-bench, where each task's tests must fail before the
  fix and pass after it)
- **Answers that go out of date.** Some right answers change when the
  world does: a price, a fee, a policy. Mark a tag as one that changes
  (`pricing`, `policy`), with a review interval if it changes on a
  schedule. When the price changes, one button on the tag sends its
  cases back for a person to reconfirm, and the interval does the same
  when it lapses. Until they're reconfirmed, tests still grade against
  them, but every score says it rests on answers due for review, as it
  does for provisional answers now. Answer key health also lists cases
  that three or more models answer the same way and the answer key
  doesn't: when the models agree against it, the answer key is more
  likely out of date than every model wrong. Split cases already catch
  an unclear answer; this catches a stale one, which looks instead like
  every model failing.
- **Cost against accuracy on one chart.** Each model and effort setting
  as a point, so a model that matches another only at maximum effort,
  for several times the cost, is plain to see. (Artificial Analysis)
- **Failure types.** Tag cases with the kind of mistake they catch, and
  see each model's pass rate by type, so you know which kind of failure
  a switch fixes or causes. (the AI Evals course)
- **A CI gate.** `evalkeeper check` runs the quick set and fails when a
  change makes a feature worse, so a prompt change merges only behind a
  passing check. The quick set mixes the most common inputs with the
  rare ones and with cases from past problems (`caseFromFeedback`), since
  typical inputs alone miss the failures that matter most. (Braintrust,
  Promptfoo, DeepEval, Airbnb)
- **Drafts from live calls.** A small share of a feature's real calls
  become draft cases, checked on what needs no answer, so the answer key
  grows from real inputs. A random share matters: cases drawn only from
  thumbs-down answers are mostly failures, so their pass rate isn't the
  rate real users see. Rated answers find new failures; random ones
  measure how often they happen. (Datadog, Braintrust, Phoenix)
- **Pairwise review.** Read two tests' answers side by side and record
  which is better, for writing with no single right answer. (LangSmith)
- **The commit on each test,** so a score change traces to the change
  that caused it. (Braintrust)
- **Attacks you add on the page.** Type an attack, pick its kind, and
  Evalkeeper plants it in every confirmed case, beside the built-in and
  imported ones.
- **Canary leak checks.** Plant unique markers in the instructions and
  in other people's data, and fail any answer that contains one, so
  leaked instructions or data mixed between users show up. Opt-in per
  suite. (Promptfoo)
