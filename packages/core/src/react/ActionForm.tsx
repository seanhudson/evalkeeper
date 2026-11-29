"use client";

import type { FormHTMLAttributes, ReactNode } from "react";
import { useNotify } from "./pieces.js";
import type { FormAction } from "./app.js";

/** What a save says when it fails and the action gave no reason. */
export const SAVE_FAILED = "Couldn't save that. Please try again.";

/**
 * Next.js ends a server action early by throwing (a redirect, not found):
 * those aren't failures, and must reach Next.js as thrown.
 */
function isNextSignal(e: unknown): boolean {
  if (typeof e !== "object" || e === null || !("digest" in e)) return false;
  const { digest } = e;
  return typeof digest === "string" && digest.startsWith("NEXT_");
}

/**
 * A form that runs a server action and says how it went in your app's
 * toast (`EvalComponents.notify`): `done` once it's saved, `failed` if it
 * throws. Use it for every form that saves or changes something, so each
 * one tells the person it worked. Without a toast it's a plain form: no
 * message on success, and a failure reaches the page's error boundary as
 * before.
 *
 * @param props - The action, the messages, and the form's own attributes.
 */
export function ActionForm({
  action,
  done,
  failed = SAVE_FAILED,
  children,
  ...rest
}: {
  /** Your server action. Missing (an action the app didn't wire): a plain form. */
  action: FormAction | undefined;
  /** What the toast says once it's saved ("Priority saved"). */
  done: string;
  /** What the toast says when it fails. */
  failed?: string;
  children: ReactNode;
} & Omit<FormHTMLAttributes<HTMLFormElement>, "action" | "children">) {
  const notify = useNotify();
  if (!action) return <form {...rest}>{children}</form>;
  const save = action;
  async function run(form: FormData) {
    try {
      await save(form);
    } catch (e) {
      if (!notify || isNextSignal(e)) throw e;
      notify("error", failed);
      return;
    }
    notify?.("success", done);
  }
  return (
    <form action={run} {...rest}>
      {children}
    </form>
  );
}
