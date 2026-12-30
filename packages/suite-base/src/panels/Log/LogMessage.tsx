// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

// This Source Code Form is subject to the terms of the Mozilla Public
// License, v2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at http://mozilla.org/MPL/2.0/
//
// This file incorporates work covered by the following copyright and
// permission notice:
//
//   Copyright 2018-2021 Cruise LLC
//
//   This source code is licensed under the Apache License, Version 2.0,
//   found at http://www.apache.org/licenses/LICENSE-2.0
//   You may not use this file except in compliance with the License.

import { useTheme } from "@mui/material";
import * as _ from "lodash-es";
import { useMemo } from "react";
import { makeStyles } from "tss-react/mui";

import useLogStyles from "@lichtblick/suite-base/panels/Log/useLogStyles";
import { TimeDisplayMethod } from "@lichtblick/suite-base/types/panels";
import { customTypography } from "@lichtblick/theme";

import LevelToString from "./LevelToString";
import Stamp from "./Stamp";
import { AnsiSegment, AnsiStyle, ansiStyleToCss, parseAnsi } from "./ansi";
import { NormalizedLogMessage } from "./types";

const useStyles = makeStyles()(() => ({
  root: {
    // Subsequent lines are indented bu using left padding, so we undo the padding for the first line
    // with textIndent
    textIndent: -20,
    paddingLeft: 20,
    whiteSpace: "pre-wrap",
    paddingTop: 1,
    paddingBottom: 1,
    lineHeight: 1,
    fontFamily: customTypography.fontMonospace,
    wordBreak: "break-word",
  },
}));

/** Message lines split into styled runs; terminal colors carry from one line to the next. */
function parseLines(message: string): AnsiSegment[][] {
  let style: AnsiStyle = {};
  return message.split("\n").map((line) => {
    const parsed = parseAnsi(line, style);
    style = parsed.style;
    return parsed.segments;
  });
}

function AnsiLine({ segments, mode }: { segments: AnsiSegment[]; mode: "light" | "dark" }) {
  return (
    <>
      {segments.map((segment, idx) => (
        // Segments never reorder, so the index is a stable key.
        <span key={idx} style={ansiStyleToCss(segment.style, mode)}>
          {segment.text}
        </span>
      ))}
    </>
  );
}

export default React.memo(function LogMessage(props: {
  value: NormalizedLogMessage;
  timestampFormat: TimeDisplayMethod;
  timeZone: string | undefined;
}) {
  const { value: msg, timestampFormat, timeZone } = props;

  const { classes, cx } = useStyles();
  const { classes: logClasses } = useLogStyles();
  const mode = useTheme().palette.mode;

  const strLevel = LevelToString(msg.level);
  const stamp = msg.stamp;

  // the first message line is rendered with the info/stamp/name
  // following newlines are rendered on their own line
  const lines = useMemo(() => parseLines(msg.message), [msg.message]);

  return (
    <div
      className={cx(classes.root, {
        [logClasses.fatal]: strLevel === "FATAL",
        [logClasses.error]: strLevel === "ERROR",
        [logClasses.warn]: strLevel === "WARN",
        [logClasses.info]: strLevel === "INFO",
        [logClasses.debug]: strLevel === "DEBUG",
      })}
    >
      <div>
        <span>[{_.padStart(strLevel, 5, " ")}]</span>
        <span>
          [<Stamp stamp={stamp} timestampFormat={timestampFormat} timeZone={timeZone} />]
        </span>
        {msg.name != undefined && <span>[{msg.name}]:</span>}
        <span>&nbsp;</span>
        <AnsiLine segments={lines[0] ?? []} mode={mode} />
      </div>
      {/* extra lines */}
      <div>
        {/* using array index as key is desired here since the index does not change */}
        {lines.slice(1).map((line, idx) => {
          return (
            <div key={idx}>
              &nbsp;&nbsp;&nbsp;&nbsp;
              <AnsiLine segments={line} mode={mode} />
            </div>
          );
        })}
      </div>
    </div>
  );
});
