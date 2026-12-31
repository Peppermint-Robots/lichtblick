// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

// This Source Code Form is subject to the terms of the Mozilla Public
// License, v2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at http://mozilla.org/MPL/2.0/

import { FormHelperText, TextField } from "@mui/material";
import { ChangeEvent, useState } from "react";

import { Field } from "@lichtblick/suite-base/context/PlayerSelectionContext";

type Props = {
  disabled: boolean;
  field: Field;
  onChange: (newValue: string | undefined) => void;
  onError: (message: string) => void;
};

export function FormField(props: Props): React.JSX.Element {
  const [error, setError] = useState<string | undefined>();
  const [resolvedHint, setResolvedHint] = useState<string | undefined>();
  const field = props.field;

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    setError(undefined);
    setResolvedHint(undefined);

    const rawValue = event.target.value;
    const value = field.resolve?.(rawValue) ?? rawValue;
    const maybeError = field.validate?.(value);

    if (maybeError instanceof Error) {
      setError(maybeError.message);
      props.onError(maybeError.message);
      return;
    }

    if (value !== rawValue.trim()) {
      setResolvedHint(`Connects to ${value}`);
    }
    props.onChange(value);
  };

  return (
    <div>
      <TextField
        fullWidth
        disabled={props.disabled}
        key={field.label}
        label={field.label}
        error={error != undefined}
        helperText={error ?? resolvedHint}
        slotProps={{
          formHelperText: {
            variant: "standard",
          },
          input: {
            notched: false,
          },
          inputLabel: {
            shrink: true,
          },
        }}
        placeholder={field.placeholder}
        defaultValue={field.defaultValue}
        onChange={onChange}
        variant="outlined"
      />
      <FormHelperText>{field.description}</FormHelperText>
    </div>
  );
}
