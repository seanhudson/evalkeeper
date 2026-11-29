"use client";

import { Menu, MenuForm } from "./Menu.js";
import type { FormAction } from "./app.js";

/**
 * A model row's menu: test it (with what that costs now), make it live,
 * or make it the fallback, where the row allows either. Keeps the model
 * table narrow. The eval pages' one `Menu`.
 */
export function ModelMenu({
  suite,
  model,
  label,
  test,
  makeLive,
  makeFallback,
  remove,
  effort,
}: {
  suite: string;
  model: string;
  /** The model's name, for the button's accessible name. */
  label: string;
  /**
   * Your testModel action, its words ("Test", "Test again"), and what
   * testing costs now ("free, all 34 reused"), when known.
   */
  test?: { action: FormAction; text: string; note: string | null };
  /** Your makeLive action, when the model can be made live. */
  makeLive: FormAction | null;
  /** Your makeFallback action, when it can be the fallback. */
  makeFallback: FormAction | null;
  /** Your removeModel action, when the model can leave this suite's tests. */
  remove?: FormAction | null | undefined;
  /**
   * The row's reasoning setting, for a row at a setting other than the
   * feature's (null: the model's own default); unset for the others.
   */
  effort?: string | null | undefined;
}) {
  if (!test && !makeLive && !makeFallback && !remove) return null;
  const fields = {
    suite,
    model,
    effort: effort === undefined ? undefined : (effort ?? "default"),
  };
  return (
    <Menu label={`Choose ${label}`}>
      {test && (
        <MenuForm
          action={test.action}
          done="Test started"
          fields={fields}
          note={test.note}
        >
          {test.text}
        </MenuForm>
      )}
      {makeLive && (
        <MenuForm action={makeLive} done="Model made live" fields={fields}>
          Make live
        </MenuForm>
      )}
      {makeFallback && (
        <MenuForm action={makeFallback} done="Fallback set" fields={fields}>
          Make fallback
        </MenuForm>
      )}
      {remove && (
        <MenuForm
          action={remove}
          done="Removed from this suite"
          fields={{ suite, model }}
        >
          Remove from this suite
        </MenuForm>
      )}
    </Menu>
  );
}
