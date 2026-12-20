import React from "react";

const iconProps = {
  width: 16,
  height: 16,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
};

const ICONS = {
  iphone: (
    <svg {...iconProps}>
      <rect x="7" y="2.5" width="10" height="19" rx="2.2" />
      <path d="M10 5.2h4" />
    </svg>
  ),
  ipad: (
    <svg {...iconProps}>
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="M10.5 18.2h3" />
    </svg>
  ),
  mac: (
    <svg {...iconProps}>
      <rect x="3.5" y="4.5" width="17" height="11.5" rx="1.6" />
      <path d="M2.5 19.5h19" />
    </svg>
  ),
  watch: (
    <svg {...iconProps}>
      <rect x="7" y="6.5" width="10" height="11" rx="3" />
      <path d="M9 6.5V4.2h6V6.5M9 17.5v2.3h6v-2.3" />
    </svg>
  ),
  airpods: (
    <svg {...iconProps}>
      <path d="M8.2 4.8c1.8 0 3.1 1.6 3.1 3.6v2.2c0 1-.7 1.8-1.6 1.8H8.4" />
      <path d="M8.2 4.8C6.6 4.8 5.4 6.3 5.4 8.2v7.4c0 1.5 1 2.6 2.4 2.6" />
      <path d="M15.8 4.8c-1.8 0-3.1 1.6-3.1 3.6v2.2c0 1 .7 1.8 1.6 1.8h1.3" />
      <path d="M15.8 4.8c1.6 0 2.8 1.5 2.8 3.4v7.4c0 1.5-1 2.6-2.4 2.6" />
    </svg>
  ),
  vision: (
    <svg {...iconProps}>
      <path d="M3.5 12c2.2-3.4 5-5 8.5-5s6.3 1.6 8.5 5c-2.2 3.4-5 5-8.5 5s-6.3-1.6-8.5-5Z" />
      <circle cx="12" cy="12" r="2.2" />
    </svg>
  ),
  home: (
    <svg {...iconProps}>
      <rect x="6" y="4" width="12" height="16" rx="3" />
      <circle cx="12" cy="12" r="2.4" />
    </svg>
  ),
  displays: (
    <svg {...iconProps}>
      <rect x="3.5" y="4.5" width="17" height="12" rx="1.6" />
      <path d="M9 20h6M12 16.5V20" />
    </svg>
  ),
  accessories: (
    <svg {...iconProps}>
      <rect x="4" y="4" width="7" height="7" rx="1.4" />
      <rect x="13" y="4" width="7" height="7" rx="1.4" />
      <rect x="4" y="13" width="7" height="7" rx="1.4" />
      <rect x="13" y="13" width="7" height="7" rx="1.4" />
    </svg>
  ),
};

export function ProductLineIcon({ name }) {
  return ICONS[name] ?? ICONS.accessories;
}
