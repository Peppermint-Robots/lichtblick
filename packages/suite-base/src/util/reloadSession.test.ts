/** @jest-environment jsdom */

// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

import {
  claimReloadRestore,
  forgetOpenFiles,
  isPageReload,
  readReloadSession,
  rememberOpenFiles,
  rememberPlaybackTime,
} from "./reloadSession";

function file(name: string): File {
  return new File([""], name);
}

const pathOf = (f: File) => `/data/${f.name}`;

const json = (value: unknown): string => JSON.stringify(value) ?? "";

describe("reloadSession", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it("remembers open files by path, then the playhead", () => {
    rememberOpenFiles([file("a.mcap"), file("b.mcap")], pathOf);
    rememberPlaybackTime({ sec: 12, nsec: 5 });

    expect(readReloadSession()).toEqual({
      paths: ["/data/a.mcap", "/data/b.mcap"],
      time: { sec: 12, nsec: 5 },
    });
  });

  it("keeps the playhead when the same files are reopened after a reload", () => {
    rememberOpenFiles([file("a.mcap")], pathOf);
    rememberPlaybackTime({ sec: 12, nsec: 0 });

    rememberOpenFiles([file("a.mcap")], pathOf);

    expect(readReloadSession()?.time).toEqual({ sec: 12, nsec: 0 });
  });

  it("drops the playhead when different files are opened", () => {
    rememberOpenFiles([file("a.mcap")], pathOf);
    rememberPlaybackTime({ sec: 12, nsec: 0 });

    rememberOpenFiles([file("b.mcap")], pathOf);

    expect(readReloadSession()).toEqual({
      paths: ["/data/b.mcap"],
      time: undefined,
    });
  });

  it("remembers nothing when a file has no path or paths are unavailable", () => {
    rememberOpenFiles([file("a.mcap")], () => "");
    expect(readReloadSession()).toBeUndefined();

    rememberOpenFiles([file("a.mcap")], undefined);
    expect(readReloadSession()).toBeUndefined();
  });

  it("forgets the files, and ignores a playhead with no files", () => {
    rememberOpenFiles([file("a.mcap")], pathOf);
    forgetOpenFiles();
    rememberPlaybackTime({ sec: 1, nsec: 0 });

    expect(readReloadSession()).toBeUndefined();
  });

  it("ignores malformed storage", () => {
    sessionStorage.setItem("lichtblick.reloadSession", "{not json");
    expect(readReloadSession()).toBeUndefined();
    sessionStorage.setItem("lichtblick.reloadSession", json({ paths: [3] }));
    expect(readReloadSession()).toBeUndefined();
  });
  it("lets a page load claim the restore only once", () => {
    expect(claimReloadRestore("load-1")).toBe(true);
    expect(claimReloadRestore("load-1")).toBe(false);
    expect(claimReloadRestore("load-2")).toBe(true);
  });

  it("tells a reload from a fresh page load", () => {
    const navigation = (type: string) => [{ type } as unknown as PerformanceEntry];
    performance.getEntriesByType = jest.fn();
    const spy = jest.spyOn(performance, "getEntriesByType");

    spy.mockReturnValue(navigation("reload"));
    expect(isPageReload()).toBe(true);
    spy.mockReturnValue(navigation("navigate"));
    expect(isPageReload()).toBe(false);
    spy.mockImplementation(() => {
      throw new TypeError("not supported");
    });
    expect(isPageReload()).toBe(false);
  });
});
