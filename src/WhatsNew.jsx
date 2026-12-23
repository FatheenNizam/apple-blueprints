import React from "react";
import {
  AppWindow,
  BatteryCharging,
  Camera,
  Cpu,
  HeartPulse,
  Image,
  MapPin,
  MemoryStick,
  Monitor,
  Palette,
  Shield,
  Smartphone,
  Sparkles,
  Tag,
  Volume2,
  Wifi,
} from "lucide-react";
import { getFeatureIconId } from "./featureIcons";

const ICONS = {
  chip: Cpu,
  camera: Camera,
  display: Monitor,
  battery: BatteryCharging,
  audio: Volume2,
  health: HeartPulse,
  connectivity: Wifi,
  design: Smartphone,
  memory: MemoryStick,
  software: AppWindow,
  graphics: Image,
  finishes: Palette,
  location: MapPin,
  security: Shield,
  pricing: Tag,
  spark: Sparkles,
};

function FeatureIcon({ id }) {
  const Icon = ICONS[id] ?? ICONS.spark;

  return <Icon className="feature-icon" aria-hidden="true" />;
}

export function WhatsNew({ features, status }) {
  if (!features?.length) {
    return null;
  }

  const heading = status === "rumored" ? "What's expected to change" : "What's new";

  return (
    <section className="whats-new" aria-labelledby="whats-new-heading">
      <h3 id="whats-new-heading">{heading}</h3>
      <ul className="whats-new-grid" role="list">
        {features.map((feature) => (
          <li key={feature} className="whats-new-tile">
            <span className="whats-new-icon" aria-hidden="true">
              <FeatureIcon id={getFeatureIconId(feature)} />
            </span>
            <span className="whats-new-copy">{feature}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
