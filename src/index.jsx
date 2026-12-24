import React from "react";
import { RouterProvider } from "react-router-dom";
import { createRoot } from "react-dom/client";
import { router } from "./router";
import { watchImages } from "./eagerImages";

const wrapper = document.querySelector("#wrapper");
watchImages(wrapper);
const root = createRoot(wrapper);
root.render(<RouterProvider router={router} />);
