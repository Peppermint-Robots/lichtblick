/** @jest-environment jsdom */

// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

import { act, renderHook } from "@testing-library/react";

import MockMessagePipelineProvider from "@lichtblick/suite-base/components/MessagePipeline/MockMessagePipelineProvider";

import { LogMessageEvent, NormalizedLogMessage } from "./types";
import { mergeKeptLines, useSeekToLine } from "./useSeekToLine";

function line(sec: number, topic = "/rosout"): LogMessageEvent {
  return {
    topic,
    schemaName: "rcl_interfaces/msg/Log",
    receiveTime: { sec, nsec: 0 },
    sizeInBytes: 0,
    message: {
      stamp: { sec, nsec: 0 },
      level: 20,
      name: "node",
      msg: `at ${sec}`,
      file: "",
      function: "",
      line: 0,
    },
  };
}

function clicked(sec: number): NormalizedLogMessage {
  return { stamp: { sec, nsec: 0 }, level: 2, message: `at ${sec}`, receiveTime: { sec, nsec: 0 } };
}

const secs = (messages: readonly LogMessageEvent[]) => messages.map((m) => m.receiveTime.sec);

describe("mergeKeptLines", () => {
  const kept = {
    topic: "/rosout",
    messages: [line(1), line(2)],
    until: { sec: 2, nsec: 0 },
    armedAt: 0,
    seekedAt: 1,
  };

  it("returns the history unchanged when nothing is kept", () => {
    const history = [line(1), line(5)];
    expect(mergeKeptLines(undefined, "/rosout", history)).toBe(history);
  });

  it("keeps the lines up to the click and appends only later ones", () => {
    // The seek backfills the clicked line (2 s) again: it must not show twice.
    expect(secs(mergeKeptLines(kept, "/rosout", [line(2), line(3), line(4)]))).toEqual([
      1, 2, 3, 4,
    ]);
  });

  it("shows only the kept lines until the seek lands", () => {
    const armed = { ...kept, seekedAt: undefined };
    expect(secs(mergeKeptLines(armed, "/rosout", [line(1), line(2), line(3)]))).toEqual([1, 2]);
  });

  it("ignores kept lines from another topic", () => {
    const history = [line(9, "/other")];
    expect(mergeKeptLines(kept, "/other", history)).toBe(history);
  });
});

describe("useSeekToLine", () => {
  type Props = { history: readonly LogMessageEvent[]; lastSeekTime: number };

  function setup(seekPlayback: jest.Mock | undefined, initial: Props) {
    return renderHook(({ history }: Props) => useSeekToLine("/rosout", history), {
      initialProps: initial,
      // Re-rendered with the props passed to `rerender`, so `lastSeekTime` follows the test.
      wrapper: function Wrapper({ children }: { children: React.ReactNode }) {
        return (
          <MockMessagePipelineProvider
            seekPlayback={seekPlayback}
            activeData={{ lastSeekTime: currentSeek }}
          >
            {children}
          </MockMessagePipelineProvider>
        );
      },
    });
  }
  let currentSeek = 1;

  beforeEach(() => {
    currentSeek = 1;
  });

  it("seeks to the clicked line's receive time and keeps the list up to it", () => {
    // Given
    const seekPlayback = jest.fn();
    const full = [line(1), line(2), line(3), line(4)];
    const { result, rerender } = setup(seekPlayback, { history: full, lastSeekTime: 1 });

    // When
    act(() => {
      result.current.onSelect!(clicked(2));
    });

    // Then: playback seeks there, and the lines after the click leave the list at once.
    expect(seekPlayback).toHaveBeenCalledWith({ sec: 2, nsec: 0 });
    expect(secs(result.current.messages)).toEqual([1, 2]);

    // When the seek lands, the history restarts from the backfilled line.
    currentSeek = 2;
    rerender({ history: [line(2)], lastSeekTime: 2 });
    // Then the kept lines survive it, with no duplicate.
    expect(secs(result.current.messages)).toEqual([1, 2]);

    // When playback continues past the click.
    rerender({ history: [line(2), line(3)], lastSeekTime: 2 });
    // Then the new lines follow the kept ones.
    expect(secs(result.current.messages)).toEqual([1, 2, 3]);

    // When someone seeks elsewhere (the timeline).
    currentSeek = 3;
    rerender({ history: [line(9)], lastSeekTime: 3 });
    // Then the list is the player's history again.
    expect(secs(result.current.messages)).toEqual([9]);
  });

  it("offers no click handler when the source cannot seek", () => {
    const { result } = setup(undefined, { history: [line(1)], lastSeekTime: 1 });
    expect(result.current.onSelect).toBeUndefined();
    expect(secs(result.current.messages)).toEqual([1]);
  });
});
