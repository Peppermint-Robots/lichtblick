// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

import type { NetworkInterface } from "@lichtblick/suite-base/OsContext";

import { isHostIdShorthand, localSubnetPrefix, resolveWebSocketUrl } from "./webSocketUrl";

function iface(name: string, address: string, overrides: Partial<NetworkInterface> = {}): NetworkInterface {
  return { name, address, family: "IPv4", internal: false, mac: "", netmask: "255.255.255.0", ...overrides };
}

describe("resolveWebSocketUrl", () => {
  it.each([
    ["42", "ws://192.168.7.42:8765"],
    ["42:9090", "ws://192.168.7.42:9090"],
    ["1.42", "ws://192.168.1.42:8765"],
    ["10.0.0.5", "ws://10.0.0.5:8765"],
    ["robot.local", "ws://robot.local:8765"],
    ["robot.local:1234", "ws://robot.local:1234"],
    ["  42  ", "ws://192.168.7.42:8765"],
    ["ws://localhost:8765", "ws://localhost:8765"],
    ["wss://example.com/bridge", "wss://example.com/bridge"],
  ])("resolves %p to %p", (input, expected) => {
    expect(resolveWebSocketUrl(input, "192.168.7", 8765)).toBe(expected);
  });

  it("leaves a bare host id alone when the subnet is unknown", () => {
    expect(resolveWebSocketUrl("42", undefined, 8765)).toBe("42");
  });
});

describe("localSubnetPrefix", () => {
  it("prefers a 192.168 network over other private ones", () => {
    const interfaces = [iface("eth0", "10.1.2.3"), iface("wlp2s0", "192.168.7.20")];
    expect(localSubnetPrefix(interfaces)).toBe("192.168.7");
  });

  it("ignores loopback, IPv6 and container or VPN adapters", () => {
    const interfaces = [
      iface("lo", "127.0.0.1", { internal: true }),
      iface("docker0", "192.168.99.1"),
      iface("tailscale0", "192.168.50.1"),
      iface("wlp2s0", "fe80::1", { family: "IPv6" }),
      iface("wlp2s0", "10.4.5.6"),
    ];
    expect(localSubnetPrefix(interfaces)).toBe("10.4.5");
  });

  it("falls back to the page address in a web build", () => {
    expect(localSubnetPrefix([], "192.168.3.9")).toBe("192.168.3");
    expect(localSubnetPrefix([], "example.com")).toBeUndefined();
    expect(localSubnetPrefix([])).toBeUndefined();
  });
});

describe("isHostIdShorthand", () => {
  it.each([
    ["42", true],
    ["42:9090", true],
    ["1.42", false],
    ["ws://42", false],
    ["robot", false],
  ])("%p → %p", (input, expected) => {
    expect(isHostIdShorthand(input)).toBe(expected);
  });
});
