// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

/** Text styling carried by ANSI SGR escape codes, as a terminal applies it. */
export type AnsiStyle = {
  /** 0-15 for the terminal palette, else a CSS color from a 256-color or truecolor code. */
  color?: number | string;
  bold?: boolean;
  dim?: boolean;
  italic?: boolean;
  underline?: boolean;
};

export type AnsiSegment = { text: string; style: AnsiStyle };

// CSI sequences (colors, cursor moves, clears); only SGR ("m") carries styling.
// eslint-disable-next-line no-control-regex
const CSI_PATTERN = /\x1b\[([0-9;?]*)([@-~])/g;
// eslint-disable-next-line no-control-regex
const STRAY_ESCAPE_PATTERN = /\x1b/g;

/** Removes ANSI escape codes, leaving the text a terminal would show. */
export function stripAnsi(text: string): string {
  if (!text.includes("\x1b")) {
    return text;
  }
  return text.replace(CSI_PATTERN, "").replace(STRAY_ESCAPE_PATTERN, "");
}

function cubeChannel(value: number): number {
  return value === 0 ? 0 : 55 + value * 40;
}

/** xterm's 256-color table, for indexes past the 16-color palette. */
function xterm256(index: number): number | string {
  if (index < 16) {
    return index;
  }
  if (index < 232) {
    const cube = index - 16;
    const r = cubeChannel(Math.floor(cube / 36));
    const g = cubeChannel(Math.floor(cube / 6) % 6);
    const b = cubeChannel(cube % 6);
    return `rgb(${r}, ${g}, ${b})`;
  }
  const gray = 8 + (index - 232) * 10;
  return `rgb(${gray}, ${gray}, ${gray})`;
}

/** Applies SGR parameters to a style. Background colors are skipped: the panel keeps its own. */
function applySgr(style: AnsiStyle, params: number[]): AnsiStyle {
  const next = { ...style };
  for (let i = 0; i < params.length; i++) {
    const code = params[i]!;
    if (code === 0) {
      delete next.color;
      delete next.bold;
      delete next.dim;
      delete next.italic;
      delete next.underline;
    } else if (code === 1) {
      next.bold = true;
    } else if (code === 2) {
      next.dim = true;
    } else if (code === 3) {
      next.italic = true;
    } else if (code === 4) {
      next.underline = true;
    } else if (code === 22) {
      delete next.bold;
      delete next.dim;
    } else if (code === 23) {
      delete next.italic;
    } else if (code === 24) {
      delete next.underline;
    } else if (code >= 30 && code <= 37) {
      next.color = code - 30;
    } else if (code >= 90 && code <= 97) {
      next.color = code - 90 + 8;
    } else if (code === 39) {
      delete next.color;
    } else if (code === 38 || code === 48) {
      const mode = params[i + 1];
      let color: number | string | undefined;
      if (mode === 5) {
        color = xterm256(params[i + 2] ?? 0);
        i += 2;
      } else if (mode === 2) {
        color = `rgb(${params[i + 2] ?? 0}, ${params[i + 3] ?? 0}, ${params[i + 4] ?? 0})`;
        i += 4;
      }
      if (code === 38 && color != undefined) {
        next.color = color;
      }
    }
  }
  return next;
}

/**
 * Splits text into runs of uniform ANSI styling, starting from `initial` and returning the style
 * left in effect at the end, so a style can carry across lines as it does in a terminal.
 */
export function parseAnsi(
  text: string,
  initial: AnsiStyle = {},
): { segments: AnsiSegment[]; style: AnsiStyle } {
  if (!text.includes("\x1b")) {
    return { segments: text.length > 0 ? [{ text, style: initial }] : [], style: initial };
  }
  const segments: AnsiSegment[] = [];
  let style = initial;
  let last = 0;
  const push = (end: number) => {
    const chunk = text.slice(last, end).replace(STRAY_ESCAPE_PATTERN, "");
    if (chunk.length > 0) {
      segments.push({ text: chunk, style });
    }
  };
  for (const match of text.matchAll(CSI_PATTERN)) {
    push(match.index);
    last = match.index + match[0].length;
    if (match[2] === "m") {
      const params = match[1] === "" ? [0] : match[1]!.split(";").map((p) => (Number.isFinite(Number(p)) ? Number(p) : 0));
      style = applySgr(style, params);
    }
  }
  push(text.length);
  return { segments, style };
}

// VS Code's terminal palettes, picked to stay readable on a light or a dark panel background.
const LIGHT_PALETTE = [
  "#000000", "#cd3131", "#00bc00", "#949800", "#0451a5", "#bc05bc", "#0598bc", "#555555",
  "#666666", "#cd3131", "#14ce14", "#b5ba00", "#0451a5", "#bc05bc", "#0598bc", "#a5a5a5",
];
const DARK_PALETTE = [
  "#000000", "#cd3131", "#0dbc79", "#e5e510", "#2472c8", "#bc3fbc", "#11a8cd", "#e5e5e5",
  "#666666", "#f14c4c", "#23d18b", "#f5f543", "#3b8eea", "#d670d6", "#29b8db", "#e5e5e5",
];

/** CSS for a segment; unstyled text inherits the line's log-level color. */
export function ansiStyleToCss(style: AnsiStyle, mode: "light" | "dark"): React.CSSProperties {
  const css: React.CSSProperties = {};
  if (style.color != undefined) {
    const palette = mode === "dark" ? DARK_PALETTE : LIGHT_PALETTE;
    css.color = typeof style.color === "number" ? palette[style.color] : style.color;
  }
  if (style.bold === true) {
    css.fontWeight = "bold";
  }
  if (style.dim === true) {
    css.opacity = 0.7;
  }
  if (style.italic === true) {
    css.fontStyle = "italic";
  }
  if (style.underline === true) {
    css.textDecoration = "underline";
  }
  return css;
}
