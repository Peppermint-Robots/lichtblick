// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

import { useCallback, useEffect, useMemo, useState } from "react";

import { compare, Time } from "@lichtblick/rostime";
import {
  MessagePipelineContext,
  useMessagePipeline,
} from "@lichtblick/suite-base/components/MessagePipeline";

import { LogMessageEvent, NormalizedLogMessage } from "./types";

function selectSeekPlayback(ctx: MessagePipelineContext) {
  return ctx.seekPlayback;
}

function selectLastSeekTime(ctx: MessagePipelineContext) {
  return ctx.playerState.activeData?.lastSeekTime;
}

/**
 * The lines up to a clicked one, kept across the seek it starts: a seek clears the message
 * history, which would otherwise empty the list under the click.
 */
export type KeptLines = {
  topic: string;
  messages: readonly LogMessageEvent[];
  until: Time;
  /** `lastSeekTime` when the click happened; the next value is this panel's own seek. */
  armedAt: number | undefined;
  seekedAt?: number;
};

/**
 * The kept lines followed by those received after them, or the history as is. Until the seek
 * lands the history is still the pre-click one, so only the kept lines show.
 */
export function mergeKeptLines(
  kept: KeptLines | undefined,
  topic: string,
  history: readonly LogMessageEvent[],
): readonly LogMessageEvent[] {
  if (kept?.topic !== topic) {
    return history;
  }
  if (kept.seekedAt == undefined) {
    return kept.messages;
  }
  return [...kept.messages, ...history.filter((m) => compare(m.receiveTime, kept.until) > 0)];
}

/**
 * Click a line to seek playback to it. The list then ends at that line, as it would had playback
 * just reached it, and grows again as playback continues. `onSelect` is undefined where the
 * source cannot seek (a live connection).
 */
export function useSeekToLine(
  topic: string,
  history: readonly LogMessageEvent[],
): { messages: readonly LogMessageEvent[]; onSelect?: (item: NormalizedLogMessage) => void } {
  const seekPlayback = useMessagePipeline(selectSeekPlayback);
  const lastSeekTime = useMessagePipeline(selectLastSeekTime);
  const [kept, setKept] = useState<KeptLines | undefined>();

  // The first seek after a click is the click's own; any seek after that drops the kept lines.
  useEffect(() => {
    if (kept == undefined || lastSeekTime === kept.armedAt) {
      return;
    }
    if (kept.seekedAt == undefined) {
      setKept({ ...kept, seekedAt: lastSeekTime });
    } else if (lastSeekTime !== kept.seekedAt) {
      setKept(undefined);
    }
  }, [kept, lastSeekTime]);

  const messages = useMemo(() => mergeKeptLines(kept, topic, history), [kept, topic, history]);

  const onSelect = useCallback(
    (item: NormalizedLogMessage) => {
      const until = item.receiveTime;
      if (seekPlayback == undefined || until == undefined) {
        return;
      }
      setKept({
        topic,
        messages: messages.filter((m) => compare(m.receiveTime, until) <= 0),
        until,
        armedAt: lastSeekTime,
      });
      seekPlayback(until);
    },
    [lastSeekTime, messages, seekPlayback, topic],
  );

  return { messages, onSelect: seekPlayback != undefined ? onSelect : undefined };
}
