import React from "react";
import { Navigate, createBrowserRouter, useLocation } from "react-router-dom";
import { ProductPage } from "./lazyPages";
import { NewsArticle } from "./NewsArticle";
import { App } from "./App";

function locationSuffix(location) {
  return `${location.search}${location.hash}`;
}

function PreserveHashRedirect({ to }) {
  const location = useLocation();
  return <Navigate to={`${to}${locationSuffix(location)}`} replace />;
}

function TrailingSlashRedirect({ to }) {
  const location = useLocation();
  if (!location.pathname.endsWith("/") || location.pathname === "/") {
    return null;
  }

  return <Navigate to={`${to}${locationSuffix(location)}`} replace />;
}

export const router = createBrowserRouter([
  {
    path: "/",
    element: <App />,
    children: [
      {
        path: "/product/magsafe-charger-25w-qi2",
        element: <PreserveHashRedirect to="/product/magsafe-charger-25w" />,
      },
      {
        path: "/product/:product",
        element: <ProductPage />,
      },
      {
        path: "/timeline",
        element: null,
      },
      {
        path: "/timeline/",
        element: <TrailingSlashRedirect to="/timeline" />,
      },
      {
        path: "/buyers-guide",
        element: null,
      },
      {
        path: "/buyers-guide/",
        element: <TrailingSlashRedirect to="/buyers-guide" />,
      },
      {
        path: "/buyers-guide/product/magsafe-charger-25w-qi2",
        element: <PreserveHashRedirect to="/buyers-guide/product/magsafe-charger-25w" />,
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
        element: <TrailingSlashRedirect to="/explore" />,
      },
      {
        path: "/explore/product/magsafe-charger-25w-qi2",
        element: <PreserveHashRedirect to="/explore/product/magsafe-charger-25w" />,
      },
      {
        path: "/explore/product/:product",
        element: <ProductPage />,
      },
      {
        path: "/compare",
        element: null,
      },
      {
        path: "/compare/",
        element: <TrailingSlashRedirect to="/compare" />,
      },
      {
        path: "/compare/product/magsafe-charger-25w-qi2",
        element: <PreserveHashRedirect to="/compare/product/magsafe-charger-25w" />,
      },
      {
        path: "/compare/product/:product",
        element: <ProductPage />,
      },
      {
        path: "/deals",
        element: null,
      },
      {
        path: "/deals/",
        element: <TrailingSlashRedirect to="/deals" />,
      },
      {
        path: "/deals/product/magsafe-charger-25w-qi2",
        element: <PreserveHashRedirect to="/deals/product/magsafe-charger-25w" />,
      },
      {
        path: "/deals/product/:product",
        element: <ProductPage />,
      },
      {
        path: "/privacy",
        element: null,
      },
      {
        path: "/how-we-decide",
        element: null,
      },
      {
        path: "/guides",
        element: null,
      },
      {
        path: "/guides/:guide",
        element: null,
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
