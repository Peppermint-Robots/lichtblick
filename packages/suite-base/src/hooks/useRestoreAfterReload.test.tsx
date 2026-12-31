/** @jest-environment jsdom */

// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

import { renderHook } from "@testing-library/react";
import { PropsWithChildren } from "react";

import { Time } from "@lichtblick/rostime";
import MockMessagePipelineProvider from "@lichtblick/suite-base/components/MessagePipeline/MockMessagePipelineProvider";
import { PlayerPresence } from "@lichtblick/suite-base/players/types";
import { readReloadSession } from "@lichtblick/suite-base/util/reloadSession";

import useRestoreAfterReload from "./useRestoreAfterReload";

const json = (value: unknown): string => JSON.stringify(value) ?? "";

describe("useRestoreAfterReload", () => {
  const seekPlayback = jest.fn();
  let presence = PlayerPresence.NOT_PRESENT;
  let currentTime: Time | undefined;

  function setup(reopenFiles: jest.Mock | undefined, { isReload = true } = {}) {
    return renderHook(
      () => {
        useRestoreAfterReload(reopenFiles, () => isReload);
      },
      {
        wrapper: function Wrapper({ children }: PropsWithChildren) {
          return (
            <MockMessagePipelineProvider
              presence={presence}
              seekPlayback={seekPlayback}
              startTime={{ sec: 100, nsec: 0 }}
              endTime={{ sec: 200, nsec: 0 }}
              currentTime={currentTime}
            >
              {children}
            </MockMessagePipelineProvider>
          );
        },
      },
    );
  }

  beforeEach(() => {
    sessionStorage.clear();
    seekPlayback.mockClear();
    presence = PlayerPresence.NOT_PRESENT;
    currentTime = undefined;
  });

  it("reopens the saved files and seeks to the saved playhead once the player is ready", () => {
    // Given
    sessionStorage.setItem(
      "lichtblick.reloadSession",
      json({ paths: ["/data/a.mcap"], time: { sec: 150, nsec: 0 } }),
    );
    const reopenFiles = jest.fn().mockResolvedValue(undefined);

    // When
    const { rerender } = setup(reopenFiles);

    // Then
    expect(reopenFiles).toHaveBeenCalledWith(["/data/a.mcap"]);
    expect(seekPlayback).not.toHaveBeenCalled();

    presence = PlayerPresence.PRESENT;
    rerender();
    expect(seekPlayback).toHaveBeenCalledWith({ sec: 150, nsec: 0 });
  });

  it("does not seek outside the recording", () => {
    sessionStorage.setItem(
      "lichtblick.reloadSession",
      json({ paths: ["/data/a.mcap"], time: { sec: 999, nsec: 0 } }),
    );
    presence = PlayerPresence.PRESENT;

    setup(jest.fn().mockResolvedValue(undefined));

    expect(seekPlayback).not.toHaveBeenCalled();
  });

  it("does nothing without a saved session or a way to reopen files", () => {
    const reopenFiles = jest.fn().mockResolvedValue(undefined);
    setup(reopenFiles);
    expect(reopenFiles).not.toHaveBeenCalled();

    sessionStorage.setItem(
      "lichtblick.reloadSession",
      json({ paths: ["/data/a.mcap"] }),
    );
    setup(undefined);
    expect(seekPlayback).not.toHaveBeenCalled();
  });

  it("saves the playhead when the page is hidden for a reload", () => {
    sessionStorage.setItem(
      "lichtblick.reloadSession",
      json({ paths: ["/data/a.mcap"] }),
    );
    presence = PlayerPresence.PRESENT;
    currentTime = { sec: 120, nsec: 7 };
    setup(undefined);

    window.dispatchEvent(new Event("pagehide"));

    expect(readReloadSession()?.time).toEqual({ sec: 120, nsec: 7 });
  });

  it("does not reopen files opened after the first mount when remounted", () => {
    const reopenFiles = jest.fn().mockResolvedValue(undefined);
    setup(reopenFiles).unmount();

    sessionStorage.setItem(
      "lichtblick.reloadSession",
      json({ paths: ["/data/a.mcap"] }),
    );
    setup(reopenFiles);

    expect(reopenFiles).not.toHaveBeenCalled();
  });

  it("does not reopen the files again when remounted in the same page load", () => {
    sessionStorage.setItem(
      "lichtblick.reloadSession",
      json({ paths: ["/data/a.mcap"] }),
    );
    const reopenFiles = jest.fn().mockResolvedValue(undefined);

    setup(reopenFiles).unmount();
    setup(reopenFiles);

    expect(reopenFiles).toHaveBeenCalledTimes(1);
  });

  it("does not reopen files in a new window, only after a reload", () => {
    sessionStorage.setItem("lichtblick.reloadSession", json({ paths: ["/data/a.mcap"] }));
    const reopenFiles = jest.fn().mockResolvedValue(undefined);

    setup(reopenFiles, { isReload: false });

    expect(reopenFiles).not.toHaveBeenCalled();
  });
});
