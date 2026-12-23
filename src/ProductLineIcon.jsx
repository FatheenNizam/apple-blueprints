import React from "react";
import {
  CircleDot,
  Glasses,
  HardDrive,
  Headphones,
  Keyboard,
  Laptop,
  Monitor,
  Mouse,
  Pencil,
  PlugZap,
  RectangleGoggles,
  Smartphone,
  Sparkles,
  Speaker,
  Tablet,
  Touchpad,
  Tv,
  TvMinimal,
  Watch,
} from "lucide-react";
import { productIcons } from "./productIcons";

const ICONS = {
  smartphone: Smartphone,
  laptop: Laptop,
  tablet: Tablet,
  pencil: Pencil,
  keyboard: Keyboard,
  watch: Watch,
  remote: TvMinimal,
  headphones: Headphones,
  monitor: Monitor,
  "hard-drive": HardDrive,
  tv: Tv,
  speaker: Speaker,
  sparkles: Sparkles,
  plug: PlugZap,
  "tag-locator": CircleDot,
  mouse: Mouse,
  touchpad: Touchpad,
  display: Monitor,
  goggles: RectangleGoggles,
  glasses: Glasses,
};

export function ProductLineIcon({ productLine, className = "product-line-icon" }) {
  const Icon = ICONS[productIcons[productLine]];

  return Icon ? <Icon className={className} aria-hidden="true" focusable="false" /> : null;
}
