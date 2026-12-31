// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

// This Source Code Form is subject to the terms of the Mozilla Public
// License, v2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at http://mozilla.org/MPL/2.0/

import {
  CameraState,
  DEFAULT_CAMERA_STATE,
  RESET_CAMERA_STATE,
  isResetCameraView,
  makeResetCameraState,
} from "./camera";

describe("makeResetCameraState", () => {
  it("is the default target seen top-down in 2D, unrotated", () => {
    expect(makeResetCameraState()).toEqual({
      ...DEFAULT_CAMERA_STATE,
      perspective: false,
      thetaOffset: 0,
    });
  });

  it("does not share array references with the shared default", () => {
    // Handing out the shared arrays would let one reset (or immer freezing the result) corrupt
    // every later one.
    const first = makeResetCameraState();
    const second = makeResetCameraState();
    expect(first.targetOffset).not.toBe(RESET_CAMERA_STATE.targetOffset);
    expect(first.targetOffset).not.toBe(second.targetOffset);
    expect(first.target).not.toBe(RESET_CAMERA_STATE.target);
    expect(first.targetOrientation).not.toBe(RESET_CAMERA_STATE.targetOrientation);
  });

  it("survives being frozen, as immer freezes what it produces", () => {
    const state = makeResetCameraState();
    Object.freeze(state.targetOffset);
    expect(() => makeResetCameraState()).not.toThrow();
    expect(Object.isFrozen(makeResetCameraState().targetOffset)).toBe(false);
  });
});

describe("isResetCameraView", () => {
  const moved = (overrides: Partial<CameraState>): CameraState => ({
    ...makeResetCameraState(),
    ...overrides,
  });

  it("treats the default as unmoved", () => {
    expect(isResetCameraView(makeResetCameraState())).toBe(true);
    expect(isResetCameraView(RESET_CAMERA_STATE)).toBe(true);
  });

  it("treats a missing state as unmoved, so no button is offered before the camera exists", () => {
    expect(isResetCameraView(undefined)).toBe(true);
  });

  it.each([
    ["panned away", { targetOffset: [10.46, 26.25, 0] as const }],
    ["zoomed", { distance: 33.4 }],
    ["tilted", { phi: 41.1 }],
    ["rotated", { thetaOffset: 14.39 }],
    ["retargeted", { target: [5, 0, 0] as const }],
    ["reoriented", { targetOrientation: [0, 0, 1, 0] as const }],
    ["switched to 3D", { perspective: true }],
  ])("detects a camera that has been %s", (_label, overrides) => {
    expect(isResetCameraView(moved(overrides))).toBe(false);
  });

  it.each([
    ["fovy", { fovy: 60 }],
    ["near", { near: 0.01 }],
    ["far", { far: 10_000 }],
  ])("ignores the lens setting %s, which the user may have tuned deliberately", (_l, overrides) => {
    expect(isResetCameraView(moved(overrides))).toBe(true);
  });

  it("tolerates floating-point drift rather than showing the button forever", () => {
    expect(isResetCameraView(moved({ distance: RESET_CAMERA_STATE.distance + 1e-12 }))).toBe(
      true,
    );
    expect(
      isResetCameraView(moved({ targetOffset: [0, 0, -8.35587542267099e-17] as const })),
    ).toBe(true);
  });
});
