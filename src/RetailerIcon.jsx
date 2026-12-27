import React from "react";
import { Store } from "lucide-react";

// One plain shop icon for every store: we do not use or imitate their logos.
export function RetailerIcon({ retailerId, className = "retailer-icon" }) {
  // No Amazon icon: Associates may not imitate Amazon's marks, so the name stands alone.
  if (retailerId === "amazon-us") return null;
  return <Store className={className} aria-hidden="true" focusable="false" />;
}
