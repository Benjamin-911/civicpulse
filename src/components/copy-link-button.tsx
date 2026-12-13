"use client";

import { useState } from "react";

export function CopyLinkButton({ label = "Copy case link" }: { label?: string }) {
  const [message, setMessage] = useState("");

  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setMessage("Copied");
      window.setTimeout(() => setMessage(""), 2000);
    } catch {
      setMessage("Copy failed — select the address bar");
    }
  }

  return (
    <button type="button" onClick={copy} className="btn btn-secondary min-h-9 px-3 py-1.5 text-[12px]">
      {message || label}
    </button>
  );
}
