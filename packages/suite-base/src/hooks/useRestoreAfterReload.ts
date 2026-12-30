// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

import { useEffect, useState } from "react";

import Logger from "@lichtblick/log";
import { compare, Time } from "@lichtblick/rostime";
import OsContextSingleton from "@lichtblick/suite-base/OsContextSingleton";
import {
  MessagePipelineContext,
  useMessagePipeline,
  useMessagePipelineGetter,
} from "@lichtblick/suite-base/components/MessagePipeline";
import { PlayerPresence } from "@lichtblick/suite-base/players/types";
import {
  claimReloadRestore,
  isPageReload,
  readReloadSession,
  rememberPlaybackTime,
} from "@lichtblick/suite-base/util/reloadSession";

const log = Logger.getLogger(__filename);

const selectPresence = (ctx: MessagePipelineContext) =>
  ctx.playerState.presence;
const selectSeek = (ctx: MessagePipelineContext) => ctx.seekPlayback;
const selectStartTime = (ctx: MessagePipelineContext) =>
  ctx.playerState.activeData?.startTime;
const selectEndTime = (ctx: MessagePipelineContext) =>
  ctx.playerState.activeData?.endTime;

/** After a reload, reopens the files that were open and returns to the saved playhead. */
export default function useRestoreAfterReload(
  reopenFiles:
    | ((paths: string[]) => Promise<void>)
    | undefined = OsContextSingleton?.reopenFiles,
  isReload: () => boolean = isPageReload,
): void {
  const getPipeline = useMessagePipelineGetter();
  const presence = useMessagePipeline(selectPresence);
  const seekPlayback = useMessagePipeline(selectSeek);
  const startTime = useMessagePipeline(selectStartTime);
  const endTime = useMessagePipeline(selectEndTime);
  const [pendingTime, setPendingTime] = useState<Time | undefined>();

  useEffect(() => {
    if (!reopenFiles || !isReload() || !claimReloadRestore()) {
      return;
    }
    const session = readReloadSession();
    if (!session) {
      return;
    }
    setPendingTime(session.time);
    reopenFiles(session.paths).catch((err: unknown) => {
      log.error("Could not reopen files after reload", err);
    });
    // Runs once, on the first mount after a reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (
      pendingTime == undefined ||
      !seekPlayback ||
      presence !== PlayerPresence.PRESENT ||
      !startTime ||
      !endTime
    ) {
      return;
    }
    if (
      compare(pendingTime, startTime) >= 0 &&
      compare(pendingTime, endTime) <= 0
    ) {
      seekPlayback(pendingTime);
    }
    setPendingTime(undefined);
  }, [pendingTime, presence, seekPlayback, startTime, endTime]);

  useEffect(() => {
    const savePlayhead = () => {
      const currentTime = getPipeline().playerState.activeData?.currentTime;
      if (currentTime) {
        rememberPlaybackTime(currentTime);
      }
    };
    window.addEventListener("pagehide", savePlayhead);
    return () => {
      window.removeEventListener("pagehide", savePlayhead);
    };
  }, [getPipeline]);
}
