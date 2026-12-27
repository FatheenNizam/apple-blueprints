import React from "react";
import {
  IconDeviceAirpods,
  IconDeviceAirtag,
  IconDeviceDesktop,
  IconDeviceImac,
  IconDeviceIpad,
  IconDeviceLaptop,
  IconDeviceMobile,
  IconDeviceRemote,
  IconDeviceSpeaker,
  IconDeviceTv,
  IconDeviceVisionPro,
  IconDeviceWatch,
  IconHeadphones,
  IconMouse,
} from "@tabler/icons-react";
import { Glasses, HardDrive, Keyboard, Pencil, PlugZap, Sparkles, Touchpad } from "lucide-react";
import { productIcons } from "./productIcons";

const ICONS = {
  smartphone: IconDeviceMobile,
  laptop: IconDeviceLaptop,
  tablet: IconDeviceIpad,
  pencil: Pencil,
  keyboard: Keyboard,
  watch: IconDeviceWatch,
  remote: IconDeviceRemote,
  earbuds: IconDeviceAirpods,
  headphones: IconHeadphones,
  imac: IconDeviceImac,
  "mac-box": HardDrive,
  "mac-tower": HardDrive,
  "tv-box": IconDeviceTv,
  speaker: IconDeviceSpeaker,
  sparkles: Sparkles,
  plug: PlugZap,
  "tag-locator": IconDeviceAirtag,
  mouse: IconMouse,
  touchpad: Touchpad,
  display: IconDeviceDesktop,
  goggles: IconDeviceVisionPro,
  glasses: Glasses,
};

export function ProductLineIcon({ productLine, className = "product-line-icon" }) {
  const Icon = ICONS[productIcons[productLine]];

  return Icon ? <Icon className={className} aria-hidden="true" focusable="false" /> : null;
}
