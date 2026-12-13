"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function ConsoleLogin({ demoCode }: { demoCode: string | null }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");

    try {
      const response = await fetch("/api/console/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code }),
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(data?.error ?? "Sign-in failed.");
      }

      setCode("");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Sign-in failed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="card mx-auto mt-6 w-full max-w-md p-5">
      <p className="eyebrow">Console sign-in</p>
      <h1 className="mt-1 font-serif text-2xl text-ink">Agency desk access</h1>
      <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">
        This prototype console is gated by an access code. A real deployment
        would use the agency&apos;s own single sign-on and role mapping.
      </p>

      <label htmlFor="console-code" className="label mt-4">
        Access code
      </label>
      <input
        id="console-code"
        type="password"
        autoComplete="current-password"
        value={code}
        onChange={(event) => setCode(event.target.value)}
        className="field"
        placeholder="Enter the desk code"
        disabled={pending}
      />

      {demoCode ? (
        <p className="mt-2 text-[11px] text-muted">
          Judge access: the demo code is{" "}
          <code className="rounded bg-surface-2 px-1 py-0.5 font-mono text-ink-soft">
            {demoCode}
          </code>
        </p>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="mt-3 rounded-lg border border-bad/30 bg-bad-soft px-3 py-2 text-[12px] text-bad"
        >
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending || code.trim().length === 0}
        className="btn btn-primary mt-4 w-full"
      >
        {pending ? "Checking…" : "Open the console"}
      </button>
    </form>
  );
}
