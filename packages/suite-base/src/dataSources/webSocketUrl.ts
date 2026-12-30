// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

import type { NetworkInterface } from "@lichtblick/suite-base/OsContext";

// Container, VM and VPN adapters, whose subnet is not the robot's network.
const VIRTUAL_INTERFACE = /^(docker|br-|veth|virbr|vmnet|vboxnet|lxc|lxd|tun|tap|zt|tailscale|wg)/i;
const PRIVATE_IPV4 = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;
const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;
const HOST_ID = /^\d{1,3}$/;
const LAST_TWO_OCTETS = /^\d{1,3}\.\d{1,3}$/;

function firstThreeOctets(address: string): string {
  return address.split(".").slice(0, 3).join(".");
}

/** The first three octets of this computer's LAN address, preferring a 192.168 network. */
export function localSubnetPrefix(
  interfaces: readonly NetworkInterface[],
  pageHostname?: string,
): string | undefined {
  const lan = interfaces.filter(
    (iface) =>
      iface.family === "IPv4" &&
      !iface.internal &&
      !VIRTUAL_INTERFACE.test(iface.name) &&
      PRIVATE_IPV4.test(iface.address),
  );
  const chosen = lan.find((iface) => iface.address.startsWith("192.168.")) ?? lan[0];
  if (chosen) {
    return firstThreeOctets(chosen.address);
  }
  // A web build served from the robot's network knows its subnet from the page address.
  if (pageHostname != undefined && IPV4.test(pageHostname) && PRIVATE_IPV4.test(pageHostname)) {
    return firstThreeOctets(pageHostname);
  }
  return undefined;
}

/** Whether `input` is a bare host id like "42" or "42:9090", which needs the local subnet. */
export function isHostIdShorthand(input: string): boolean {
  return HOST_ID.test(input.trim().split(":")[0] ?? "");
}

/**
 * Expands shorthand to a WebSocket URL: "42" → ws://<subnet>.42:<port>, "1.42" → ws://192.168.1.42,
 * a bare host or IP gets ws:// and the port; anything with a scheme is returned unchanged.
 */
export function resolveWebSocketUrl(
  input: string,
  subnetPrefix: string | undefined,
  defaultPort: number,
): string {
  const trimmed = input.trim();
  if (trimmed === "" || trimmed.includes("://")) {
    return trimmed;
  }
  const match = /^([^:/]+)(?::(\d+))?(\/.*)?$/.exec(trimmed);
  if (!match) {
    return trimmed;
  }
  let host = match[1]!;
  const port = match[2] ?? String(defaultPort);
  const path = match[3] ?? "";
  if (HOST_ID.test(host)) {
    if (subnetPrefix == undefined) {
      return trimmed;
    }
    host = `${subnetPrefix}.${host}`;
  } else if (LAST_TWO_OCTETS.test(host)) {
    host = `192.168.${host}`;
  }
  return `ws://${host}:${port}${path}`;
}
