import React from "react";
import { Calendar, Check, CircleArrowUp, Clock, Hourglass, ThumbsUp } from "lucide-react";

const ICONS = {
  buy: Check,
  "mid-cycle": ThumbsUp,
  caution: Clock,
  wait: Hourglass,
  superseded: CircleArrowUp,
  upcoming: Calendar,
  rumored: Calendar,
  announced: Calendar,
};

// Decorative: the words next to it carry the meaning.
export function VerdictIcon({ verdict }) {
  const Icon = ICONS[verdict];

  return Icon ? <Icon className="verdict-icon" aria-hidden="true" focusable="false" /> : null;
}
