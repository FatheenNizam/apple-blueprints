import React from "react";
import { RouterProvider } from "react-router-dom";
import { createRoot } from "react-dom/client";
import { router } from "./router";
import { watchImages } from "./eagerImages";
import { preloadLazyPages } from "./lazyPages";

const wrapper = document.querySelector("#wrapper");
watchImages(wrapper);
preloadLazyPages();
const root = createRoot(wrapper);
root.render(<RouterProvider router={router} />);
