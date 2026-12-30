/** @jest-environment jsdom */
// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";

import ThemeProvider from "@lichtblick/suite-base/theme/ThemeProvider";

import LogMessage from "./LogMessage";

describe("LogMessage", () => {
  function renderMessage(message: string) {
    return render(
      <ThemeProvider isDark={false}>
        <LogMessage
          value={{ stamp: { sec: 1, nsec: 0 }, level: 2, message, name: "node" }}
          timestampFormat="SEC"
          timeZone="UTC"
        />
      </ThemeProvider>,
    );
  }

  it("shows terminal colors instead of raw escape codes", () => {
    const { container } = renderMessage("\x1b[36mLauncher ready\x1b[00m, waiting");

    expect(screen.getByText("Launcher ready")).toHaveStyle({ color: "#0598bc" });
    expect(container.textContent).not.toContain("\x1b");
    expect(container.textContent).not.toContain("[36m");
  });

  it("keeps a color running onto the next line", () => {
    renderMessage("\x1b[31mfirst\nsecond\x1b[0m");

    expect(screen.getByText("second")).toHaveStyle({ color: "#cd3131" });
  });
});
