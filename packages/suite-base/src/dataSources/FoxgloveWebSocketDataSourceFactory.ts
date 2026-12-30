// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

// This Source Code Form is subject to the terms of the Mozilla Public
// License, v2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at http://mozilla.org/MPL/2.0/

import OsContextSingleton from "@lichtblick/suite-base/OsContextSingleton";
import {
  IDataSourceFactory,
  DataSourceFactoryInitializeArgs,
} from "@lichtblick/suite-base/context/PlayerSelectionContext";
import {
  isHostIdShorthand,
  localSubnetPrefix,
  resolveWebSocketUrl,
} from "@lichtblick/suite-base/dataSources/webSocketUrl";
import FoxgloveWebSocketPlayer from "@lichtblick/suite-base/players/FoxgloveWebSocketPlayer";
import { Player } from "@lichtblick/suite-base/players/types";

const DEFAULT_PORT = 8765;

function subnetPrefix(): string | undefined {
  return localSubnetPrefix(
    OsContextSingleton?.getNetworkInterfaces() ?? [],
    typeof window === "undefined" ? undefined : window.location.hostname,
  );
}

export default class FoxgloveWebSocketDataSourceFactory implements IDataSourceFactory {
  public id = "foxglove-websocket";
  public type: IDataSourceFactory["type"] = "connection";
  public displayName = "Foxglove WebSocket";
  public iconName: IDataSourceFactory["iconName"] = "Flow";
  public description =
    "Connect to a ROS 1, ROS 2, or custom system using the Foxglove WebSocket protocol. For ROS systems, be sure to first install the foxglove_bridge ROS package.";
  public docsLinks = [
    {
      label: "ROS 1",
      url: "https://lichtblick-suite.github.io/docs/docs/connecting-to-data/frameworks/ros1/",
    },
    {
      label: "ROS 2",
      url: "https://lichtblick-suite.github.io/docs/docs/connecting-to-data/frameworks/ros2",
    },
  ];

  public formConfig = {
    fields: [
      {
        id: "url",
        label: "WebSocket URL",
        defaultValue: "ws://localhost:8765",
        description: `A full URL, or just the end of the robot's IP address ("42" or "1.42"); the rest of the address and port ${DEFAULT_PORT} are filled in.`,
        resolve: (value: string): string => resolveWebSocketUrl(value, subnetPrefix(), DEFAULT_PORT),
        validate: (newValue: string): Error | undefined => {
          if (isHostIdShorthand(newValue)) {
            return new Error("Could not find this computer's local network; enter the full address");
          }
          try {
            const url = new URL(newValue);
            if (url.protocol !== "ws:" && url.protocol !== "wss:") {
              return new Error(`Invalid protocol: ${url.protocol}`);
            }
            return undefined;
          } catch (err: unknown) {
            console.error(err);
            return new Error("Enter a valid url");
          }
        },
      },
    ],
  };

  public initialize(args: DataSourceFactoryInitializeArgs): Player | undefined {
    const url = args.params?.url;
    if (!url) {
      return;
    }

    return new FoxgloveWebSocketPlayer({
      url,
      metricsCollector: args.metricsCollector,
      sourceId: this.id,
    });
  }
}
