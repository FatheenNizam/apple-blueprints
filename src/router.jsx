import React from "react";
import { Navigate, createBrowserRouter } from "react-router-dom";
import { ProductPage } from "./ProductPage";
import { NewsArticle } from "./NewsArticle";
import { App } from "./App";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <App />,
    children: [
      {
        path: "/product/magsafe-charger-25w-qi2",
        element: <Navigate to="/product/magsafe-charger-25w" replace />,
      },
      {
        path: "/product/:product",
        element: <ProductPage />,
      },
      {
        path: "/buyers-guide",
        element: null,
      },
      {
        path: "/buyers-guide/",
        element: <Navigate to="/buyers-guide" replace />,
      },
      {
        path: "/buyers-guide/product/magsafe-charger-25w-qi2",
        element: <Navigate to="/buyers-guide/product/magsafe-charger-25w" replace />,
      },
      {
        path: "/buyers-guide/product/:product",
        element: <ProductPage />,
      },
      {
        path: "/explore",
        element: null,
      },
      {
        path: "/explore/",
        element: <Navigate to="/explore" replace />,
      },
      {
        path: "/explore/product/magsafe-charger-25w-qi2",
        element: <Navigate to="/explore/product/magsafe-charger-25w" replace />,
      },
      {
        path: "/explore/product/:product",
        element: <ProductPage />,
      },
      {
        path: "/news/",
        element: <NewsArticle />,
      },
    ],
  },
  {
    path: "*",
    element: <App />,
  },
]);
