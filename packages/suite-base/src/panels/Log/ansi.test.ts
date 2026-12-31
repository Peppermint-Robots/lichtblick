// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

import { ansiStyleToCss, parseAnsi, stripAnsi } from "./ansi";

describe("parseAnsi", () => {
  it("splits colored text the way a terminal shows it", () => {
    const { segments, style } = parseAnsi("\x1b[36mLauncher ready\x1b[00m, waiting");

    expect(segments).toEqual([
      { text: "Launcher ready", style: { color: 6 } },
      { text: ", waiting", style: {} },
    ]);
    expect(style).toEqual({});
  });

  it("handles bright colors, bold, combined codes and resets", () => {
    const { segments } = parseAnsi("\x1b[1;93mWARN\x1b[22m soft\x1b[39m plain\x1b[0m");

    expect(segments).toEqual([
      { text: "WARN", style: { bold: true, color: 11 } },
      { text: " soft", style: { color: 11 } },
      { text: " plain", style: {} },
    ]);
  });

  it("supports 256-color and truecolor codes, and ignores background colors", () => {
    expect(parseAnsi("\x1b[38;5;196ma").segments[0]?.style.color).toBe("rgb(255, 0, 0)");
    expect(parseAnsi("\x1b[38;5;244ma").segments[0]?.style.color).toBe("rgb(128, 128, 128)");
    expect(parseAnsi("\x1b[38;2;1;2;3ma").segments[0]?.style.color).toBe("rgb(1, 2, 3)");
    expect(parseAnsi("\x1b[41;48;5;21;32ma").segments[0]?.style).toEqual({ color: 2 });
  });

  it("carries a style across lines when given the previous line's style", () => {
    const first = parseAnsi("\x1b[31mline one");
    const second = parseAnsi("line two\x1b[0m", first.style);

    expect(second.segments).toEqual([{ text: "line two", style: { color: 1 } }]);
  });

  it("drops escape codes that are not colors", () => {
    expect(parseAnsi("\x1b[2Kcleared\x1b").segments).toEqual([{ text: "cleared", style: {} }]);
  });

  it("returns plain text untouched", () => {
    expect(parseAnsi("no codes").segments).toEqual([{ text: "no codes", style: {} }]);
    expect(parseAnsi("").segments).toEqual([]);
  });
});

describe("stripAnsi", () => {
  it("leaves only the text a terminal would show", () => {
    expect(stripAnsi("\x1b[36mResync\x1b[00m done\x1b[2K")).toBe("Resync done");
    expect(stripAnsi("plain")).toBe("plain");
  });
});

describe("ansiStyleToCss", () => {
  it("uses a palette readable on the panel's theme", () => {
    expect(ansiStyleToCss({ color: 3 }, "light").color).toBe("#949800");
    expect(ansiStyleToCss({ color: 3 }, "dark").color).toBe("#e5e510");
    expect(ansiStyleToCss({ color: "rgb(1, 2, 3)" }, "light").color).toBe("rgb(1, 2, 3)");
  });

  it("leaves unstyled text to inherit the log level color", () => {
    expect(ansiStyleToCss({}, "light")).toEqual({});
    expect(ansiStyleToCss({ bold: true, italic: true, underline: true, dim: true }, "dark")).toEqual(
      { fontWeight: "bold", fontStyle: "italic", textDecoration: "underline", opacity: 0.7 },
    );
  });
});
