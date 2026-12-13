"use client";

import { useState } from "react";

export function CopyButton({
  text,
  label = "Copy",
}: {
  text: string;
  label?: string;
}) {
  const [message, setMessage] = useState("");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setMessage("Copied");
      window.setTimeout(() => setMessage(""), 1500);
    } catch {
      setMessage("Copy failed");
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="rounded-md border border-line bg-surface px-2 py-1 text-[11px] font-semibold text-ink-soft hover:border-primary hover:text-primary"
    >
      {message || label}
    </button>
  );
}
