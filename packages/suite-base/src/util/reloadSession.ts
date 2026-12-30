// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

import { Time } from "@lichtblick/rostime";
import OsContextSingleton from "@lichtblick/suite-base/OsContextSingleton";

/** Files open in this window and the playhead, kept in sessionStorage so a reload can restore them. */
export type ReloadSession = {
  paths: string[];
  time?: Time;
};

const STORAGE_KEY = "lichtblick.reloadSession";
const RESTORED_KEY = "lichtblick.reloadRestored";

function isTime(value: unknown): value is Time {
  const time = value as Partial<Time> | undefined;
  return typeof time?.sec === "number" && typeof time.nsec === "number";
}

export function readReloadSession(): ReloadSession | undefined {
  try {
    const parsed = JSON.parse(
      sessionStorage.getItem(STORAGE_KEY) ?? "null",
    ) as unknown;
    const session = parsed as Partial<ReloadSession> | null;
    if (
      !Array.isArray(session?.paths) ||
      session.paths.length === 0 ||
      !session.paths.every((path) => typeof path === "string")
    ) {
      return undefined;
    }
    return {
      paths: session.paths,
      time: isTime(session.time) ? session.time : undefined,
    };
  } catch {
    return undefined;
  }
}

function writeReloadSession(session: ReloadSession | undefined): void {
  try {
    if (session) {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session) ?? "");
    } else {
      sessionStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Storage may be unavailable (e.g. private mode); reload restore is best effort.
  }
}

/** Remembers the files by path; only the desktop app can tell a File's path. */
export function rememberOpenFiles(
  files: readonly File[],
  getPathForFile:
    ((file: File) => string) | undefined = OsContextSingleton?.getPathForFile,
): void {
  const paths = getPathForFile ? files.map((file) => getPathForFile(file)) : [];
  if (paths.length === 0 || paths.some((path) => path === "")) {
    writeReloadSession(undefined);
    return;
  }
  // Reopening the same files after a reload keeps the playhead until it has been restored.
  const previous = readReloadSession();
  const samePaths = previous?.paths.join("\n") === paths.join("\n");
  writeReloadSession({ paths, time: samePaths ? previous.time : undefined });
}

export function forgetOpenFiles(): void {
  writeReloadSession(undefined);
}

export function rememberPlaybackTime(time: Time): void {
  const session = readReloadSession();
  if (session) {
    writeReloadSession({ ...session, time });
  }
}

/** True only the first time per page load, so a remount does not reopen the files again. */
export function claimReloadRestore(
  pageLoadId = String(performance.timeOrigin),
): boolean {
  try {
    if (sessionStorage.getItem(RESTORED_KEY) === pageLoadId) {
      return false;
    }
    sessionStorage.setItem(RESTORED_KEY, pageLoadId);
    return true;
  } catch {
    return false;
  }
}

/** Whether this page load came from a reload, not a new window. */
export function isPageReload(): boolean {
  try {
    return performance
      .getEntriesByType("navigation")
      .some((entry) => (entry as PerformanceNavigationTiming).type === "reload");
  } catch {
    return false;
  }
}
