// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

import * as THREE from "three";

import { applyDrawOrder, LayerSettingsOccupancyGrid, paletteToLinear } from "./OccupancyGrids";

function settings(overrides: Partial<LayerSettingsOccupancyGrid> = {}): LayerSettingsOccupancyGrid {
  return {
    visible: true,
    frameLocked: false,
    colorMode: "map",
    minColor: "#ffffffff",
    maxColor: "#000000ff",
    unknownColor: "#808080ff",
    invalidColor: "#ff00ffff",
    alpha: 1,
    drawBehind: true,
    ...overrides,
  };
}

function mesh(): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> {
  return new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial());
}

describe("applyDrawOrder", () => {
  it("draws a draw-behind grid first in the opaque pass, without writing depth", () => {
    const grid = mesh();

    applyDrawOrder(grid, settings({ alpha: 0.5 }));

    expect(grid.renderOrder).toBeLessThan(0);
    expect(grid.material.transparent).toBe(false);
    expect(grid.material.depthWrite).toBe(false);
    expect(grid.material.blending).toBe(THREE.CustomBlending);
    // Alpha must blend as NormalBlending does, or the canvas turns see-through over the map.
    expect(grid.material.blendSrcAlpha).toBe(THREE.OneFactor);
    expect(grid.material.blendDstAlpha).toBe(THREE.OneMinusSrcAlphaFactor);
  });

  it("draws a palette grid in the scene with normal transparency", () => {
    const grid = mesh();

    applyDrawOrder(grid, settings({ drawBehind: false }));

    expect(grid.material.transparent).toBe(true);
  });

  it("draws a translucent grid in the scene with normal transparency", () => {
    const grid = mesh();

    applyDrawOrder(grid, settings({ drawBehind: false, alpha: 0.5 }));

    expect(grid.renderOrder).toBe(0);
    expect(grid.material.transparent).toBe(true);
    expect(grid.material.depthWrite).toBe(false);
    expect(grid.material.blending).toBe(THREE.NormalBlending);
  });

  it("draws an opaque grid in the scene as an ordinary opaque mesh", () => {
    const grid = mesh();

    applyDrawOrder(grid, settings({ drawBehind: false, colorMode: "custom" }));

    expect(grid.renderOrder).toBe(0);
    expect(grid.material.transparent).toBe(false);
    expect(grid.material.depthWrite).toBe(true);
  });

  it("restores the scene draw order when draw behind is turned off", () => {
    const grid = mesh();
    applyDrawOrder(grid, settings({ colorMode: "custom" }));

    applyDrawOrder(grid, settings({ drawBehind: false, colorMode: "custom" }));

    expect(grid.renderOrder).toBe(0);
    expect(grid.material.depthWrite).toBe(true);
    expect(grid.material.blending).toBe(THREE.NormalBlending);
  });
});

describe("paletteToLinear", () => {
  it("converts sRGB palette colors for the linear grid texture, keeping alpha", () => {
    const [unknown, white, black] = paletteToLinear([
      [112, 137, 134, 255],
      [255, 255, 255, 128],
      [0, 0, 0, 0],
    ]);

    // sRGB 112 is about 16% linear; drawing the sRGB value as linear washed it out to near white.
    expect(unknown).toEqual([41, 63, 60, 255]);
    expect(white).toEqual([255, 255, 255, 128]);
    expect(black).toEqual([0, 0, 0, 0]);
  });
});
