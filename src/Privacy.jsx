import React from "react";

import { CONTACT_EMAIL as CONTACT } from "./contact";

function External({ href, children }) {
  return (
    <a className="external-text-link" href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <span className="visually-hidden"> (opens in a new tab)</span>
    </a>
  );
}

export function Privacy() {
  return (
    <div className="section privacy-page">
      <h2>Privacy Policy</h2>
      <p>Last updated December 23, 2026.</p>
      <p>
        Apple Blueprints has no accounts and no sign-up forms, and does not ask for your name or payment details. This
        page explains what is collected when you visit.
      </p>

      <h3>Analytics and cookies</h3>
      <p>
        We use Google Analytics to understand how the site is used. It uses cookies and similar technologies to collect
        information such as the pages you view, your device and browser, your approximate location, and clicks on store
        links. See <External href="https://policies.google.com/technologies/partner-sites">how Google uses this data</External>.
        You can block cookies in your browser or use the{" "}
        <External href="https://tools.google.com/dlpage/gaoptout">Google Analytics opt-out add-on</External>.
      </p>

      <h3>Affiliate links</h3>
      <p>
        As an Amazon Associate I earn from qualifying purchases. Amazon and other third parties may serve content,
        collect information directly from visitors, and place or recognize cookies on your browser, for example when
        you follow a link to their store. You can manage Amazon&rsquo;s personalized ads in your{" "}
        <External href="https://www.amazon.com/adprefs">Amazon advertising preferences</External>.
      </p>

      <h3>Services that run the site</h3>
      <p>
        The site is hosted by Netlify, and uses Contentful for content and images, Google Fonts and Font Awesome for
        type and icons. These services receive technical details, such as your IP address and browser type, when your
        browser loads files from them. Stores and other websites we link to have their own privacy policies.
      </p>

      <h3>Children</h3>
      <p>The site is not directed to children under 13, and we do not knowingly collect their information.</p>

      <h3>Contact and changes</h3>
      <p>
        If you email us, we use your message and address to reply. Questions or requests:{" "}
        <a className="external-text-link" href={`mailto:${CONTACT}`}>
          {CONTACT}
        </a>
        . Changes to this policy appear on this page.
      </p>
    </div>
  );
}
