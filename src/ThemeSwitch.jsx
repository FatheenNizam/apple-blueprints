import React from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { setTheme, THEMES, useTheme } from "./theme";

const ICONS = { auto: Monitor, light: Sun, dark: Moon };

export function ThemeSwitch() {
  const theme = useTheme();

  return (
    <div className="theme-switch" role="radiogroup" aria-label="Color theme">
      {THEMES.map(([value, label]) => {
        const Icon = ICONS[value];

        return (
          <label key={value}>
            <input type="radio" name="theme" value={value} checked={theme === value} onChange={() => setTheme(value)} />
            <span>
              <Icon aria-hidden="true" size={16} />
              {label}
            </span>
          </label>
        );
      })}
    </div>
  );
}
