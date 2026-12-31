/** @jest-environment jsdom */

// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

import { fireEvent, render, screen } from "@testing-library/react";

import "@testing-library/jest-dom";

import { Field } from "@lichtblick/suite-base/context/PlayerSelectionContext";

import { FormField } from "./FormField";

describe("FormField", () => {
  const onChange = jest.fn();
  const onError = jest.fn();

  function setup(field: Partial<Field>) {
    render(
      <FormField
        disabled={false}
        field={{ id: "url", label: "WebSocket URL", ...field }}
        onChange={onChange}
        onError={onError}
      />,
    );
    return screen.getByRole("textbox");
  }

  beforeEach(() => {
    onChange.mockClear();
    onError.mockClear();
  });

  it("passes on the resolved value and shows where it connects", () => {
    const input = setup({ resolve: (value) => `ws://192.168.1.${value}:8765` });

    fireEvent.change(input, { target: { value: "42" } });

    expect(onChange).toHaveBeenCalledWith("ws://192.168.1.42:8765");
    expect(screen.getByText("Connects to ws://192.168.1.42:8765")).toBeInTheDocument();
  });

  it("shows no hint when the value is used as typed", () => {
    const input = setup({ resolve: (value) => value });

    fireEvent.change(input, { target: { value: "ws://localhost:8765" } });

    expect(onChange).toHaveBeenCalledWith("ws://localhost:8765");
    expect(screen.queryByText(/Connects to/)).not.toBeInTheDocument();
  });

  it("validates the resolved value", () => {
    const validate = jest.fn((value: string) => (value.startsWith("ws://") ? undefined : new Error("bad")));
    const input = setup({ resolve: (value) => value, validate });

    fireEvent.change(input, { target: { value: "42" } });

    expect(validate).toHaveBeenCalledWith("42");
    expect(onError).toHaveBeenCalledWith("bad");
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText("bad")).toBeInTheDocument();
  });
});
