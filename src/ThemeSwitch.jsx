import React from "react";
import { setTheme, THEMES, useTheme } from "./theme";

export function ThemeSwitch() {
  const theme = useTheme();

  return (
    <fieldset className="theme-switch">
      <legend className="visually-hidden">Color theme</legend>
      {THEMES.map(([value, label]) => (
        <label key={value}>
          <input type="radio" name="theme" value={value} checked={theme === value} onChange={() => setTheme(value)} />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}
