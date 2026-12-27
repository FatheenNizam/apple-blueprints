import React from "react";
import { CircleDot, Glasses, Headphones, Keyboard, Pencil, PlugZap, Sparkles, Touchpad } from "lucide-react";
import {
  DisplayIcon,
  EarbudsIcon,
  HomePodIcon,
  IMacIcon,
  MacBookIcon,
  MacBoxIcon,
  MacTowerIcon,
  MagicMouseIcon,
  PadIcon,
  PhoneIcon,
  RemoteIcon,
  TvBoxIcon,
  VisorIcon,
  WatchIcon,
} from "./DeviceIcons";
import { productIcons } from "./productIcons";

const ICONS = {
  smartphone: PhoneIcon,
  laptop: MacBookIcon,
  tablet: PadIcon,
  pencil: Pencil,
  keyboard: Keyboard,
  watch: WatchIcon,
  remote: RemoteIcon,
  earbuds: EarbudsIcon,
  headphones: Headphones,
  imac: IMacIcon,
  "mac-box": MacBoxIcon,
  "mac-tower": MacTowerIcon,
  "tv-box": TvBoxIcon,
  speaker: HomePodIcon,
  sparkles: Sparkles,
  plug: PlugZap,
  "tag-locator": CircleDot,
  mouse: MagicMouseIcon,
  touchpad: Touchpad,
  display: DisplayIcon,
  goggles: VisorIcon,
  glasses: Glasses,
};

export function ProductLineIcon({ productLine, className = "product-line-icon" }) {
  const Icon = ICONS[productIcons[productLine]];

  return Icon ? <Icon className={className} aria-hidden="true" focusable="false" /> : null;
}
