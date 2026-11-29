"use client";

import { useCallback, useState } from "react";
import {
  EvalComponentsProvider,
  type Notify,
} from "@crowandraven/evalkeeper/react";
import { nextComponents } from "@crowandraven/evalkeeper/next/components";

/**
 * Your app's own components for Evalkeeper's screens, so they look like
 * the rest of your app. Next.js's link and refresh come first; name a
 * piece after them to use yours, and leave it out to keep Evalkeeper's
 * (`EvalComponents` lists them all). Each gets the props Evalkeeper's own
 * would, `className` included, which yours can use or ignore. Your
 * components must be client components. This file is yours: `add pages`
 * never overwrites it.
 *
 * `notify` is your app's toast: every save and change says how it went
 * through it. This example draws a small one of its own; pass your toast
 * library's instead (with sonner: `(type, message) => toast[type](message)`).
 */
export function AppComponents({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<
    { id: number; type: "success" | "error"; message: string }[]
  >([]);
  const notify = useCallback<Notify>((type, message) => {
    const id = Date.now() + Math.random();
    setToasts((all) => [...all, { id, type, message }]);
    setTimeout(() => {
      setToasts((all) => all.filter((t) => t.id !== id));
    }, 4000);
  }, []);
  return (
    <EvalComponentsProvider components={{ ...nextComponents, notify }}>
      {children}
      <div
        role="status"
        aria-live="polite"
        data-testid="toasts"
        className="pointer-events-none fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2"
      >
        {toasts.map((t) => (
          <p
            key={t.id}
            className={`rounded-md border bg-card px-3 py-2 text-sm shadow ${
              t.type === "error" ? "border-bad text-bad" : "border-line"
            }`}
          >
            {t.message}
          </p>
        ))}
      </div>
    </EvalComponentsProvider>
  );
}
