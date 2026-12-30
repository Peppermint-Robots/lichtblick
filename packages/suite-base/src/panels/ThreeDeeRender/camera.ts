// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

// This Source Code Form is subject to the terms of the Mozilla Public
// License, v2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at http://mozilla.org/MPL/2.0/

import * as THREE from "three";

import type { ColorRGBA, Vector3 } from "./ros";
import type { Pose } from "./transforms";

export type BaseShape = {
  pose: Pose;
  scale: Vector3;
  color?: ColorRGBA;
};

export type MouseEventObject = {
  object: BaseShape;
  instanceIndex?: number;
};

export type CameraState = {
  distance: number;
  perspective: boolean;
  phi: number;
  target: readonly [number, number, number];
  targetOffset: readonly [number, number, number];
  targetOrientation: readonly [number, number, number, number];
  thetaOffset: number;
  fovy: number;
  near: number;
  far: number;
};

export const DEFAULT_CAMERA_STATE: CameraState = {
  distance: 20,
  perspective: true,
  phi: 60,
  target: [0, 0, 0],
  targetOffset: [0, 0, 0],
  targetOrientation: [0, 0, 0, 1],
  thetaOffset: 45,
  fovy: 45,
  near: 0.5,
  far: 5000,
};

/** Where "Reset view" and "Reset camera" go: the default target, seen top-down in 2D, unrotated. */
export const RESET_CAMERA_STATE: CameraState = {
  ...DEFAULT_CAMERA_STATE,
  perspective: false,
  thetaOffset: 0,
};

/** A fresh copy of RESET_CAMERA_STATE; immer freezes what it stores, so never hand out the shared arrays. */
export function makeResetCameraState(): CameraState {
  return {
    ...RESET_CAMERA_STATE,
    target: [...RESET_CAMERA_STATE.target],
    targetOffset: [...RESET_CAMERA_STATE.targetOffset],
    targetOrientation: [...RESET_CAMERA_STATE.targetOrientation],
  };
}

/** Floating-point slop, so a camera nudged by rounding still counts as being at the default. */
const CAMERA_EPSILON = 1e-6;

function numbersEqual(a: number, b: number): boolean {
  return Math.abs(a - b) < CAMERA_EPSILON;
}

function vectorsEqual(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((value, index) => numbersEqual(value, b[index] ?? NaN));
}

/** Whether the camera is at the reset view; lens settings (fovy, near, far) are ignored. */
export function isResetCameraView(state: CameraState | undefined): boolean {
  if (state == undefined) {
    return true;
  }
  return (
    state.perspective === RESET_CAMERA_STATE.perspective &&
    numbersEqual(state.distance, RESET_CAMERA_STATE.distance) &&
    numbersEqual(state.phi, RESET_CAMERA_STATE.phi) &&
    numbersEqual(state.thetaOffset, RESET_CAMERA_STATE.thetaOffset) &&
    vectorsEqual(state.target, RESET_CAMERA_STATE.target) &&
    vectorsEqual(state.targetOffset, RESET_CAMERA_STATE.targetOffset) &&
    vectorsEqual(state.targetOrientation, RESET_CAMERA_STATE.targetOrientation)
  );
}

export type OrbitControlsConfig = {
  screenSpacePanning: boolean;
  mouseButtons: {
    LEFT: number;
    RIGHT: number;
  };
  touches: {
    ONE: number;
    TWO: number;
  };
  keys: {
    LEFT: string;
    RIGHT: string;
    UP: string;
    BOTTOM: string;
  };
};

export const DEFAULT_ORBIT_CONTROLS_CONFIG: OrbitControlsConfig = {
  screenSpacePanning: false,
  mouseButtons: {
    LEFT: THREE.MOUSE.PAN,
    RIGHT: THREE.MOUSE.ROTATE,
  },
  touches: {
    ONE: THREE.TOUCH.PAN,
    TWO: THREE.TOUCH.DOLLY_ROTATE,
  },
  keys: { LEFT: "KeyA", RIGHT: "KeyD", UP: "KeyW", BOTTOM: "KeyS" },
};
