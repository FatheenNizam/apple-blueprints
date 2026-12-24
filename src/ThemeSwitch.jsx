import React from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { setTheme, THEMES, useTheme } from "./theme";

const ICONS = { auto: Monitor, light: Sun, dark: Moon };

export function ThemeSwitch() {
  const theme = useTheme();

  const index = THEMES.findIndex(([value]) => value === theme);

  return (
    <div className="theme-switch" role="radiogroup" aria-label="Color theme" style={{ "--theme-index": index }}>
      {THEMES.map(([value, label]) => {
        const Icon = ICONS[value];

        return (
          <label key={value} title={label}>
            <input type="radio" name="theme" value={value} checked={theme === value} onChange={() => setTheme(value)} />
            <span>
              <Icon aria-hidden="true" size={14} />
              <span className="theme-switch-name">{label}</span>
            </span>
          </label>
        );
      })}
    </div>
  );
}
