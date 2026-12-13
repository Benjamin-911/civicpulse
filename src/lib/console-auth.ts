import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const CONSOLE_COOKIE = "cp_console";

export function consoleCode(): string {
  return process.env.CONSOLE_CODE || "civicpulse-demo";
}

export function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) {
    // Compare against itself so the failure still takes constant time.
    timingSafeEqual(a, a);
    return false;
  }
  return timingSafeEqual(a, b);
}

export async function isConsoleAuthed(): Promise<boolean> {
  const store = await cookies();
  const value = store.get(CONSOLE_COOKIE)?.value;
  return Boolean(value) && safeEqual(value!, consoleCode());
}
