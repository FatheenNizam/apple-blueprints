import React from "react";

import { AMAZON_STATEMENT } from "./amazonLink";
import { CONTACT_EMAIL } from "./contact";
import { VERDICT_LABELS } from "./releaseCycle";
import { VerdictIcon } from "./VerdictIcon";

export function HowWeDecide() {
  return (
    <div className="section how-page">
      <h2>How we decide</h2>
      <p className="how-lead">
        Apple Blueprints answers one question: should you buy it now, or wait? Here is how we get to the answer.
      </p>

      <h3>Buy or wait</h3>
      <p>
        We look at how long each product line usually goes between new models, how long the current one has been out, and
        whether a successor has been announced or rumored.
      </p>
      <dl className="home-advice">
        {[
          ["buy", "Early in its usual cycle. Where a line has little history, it came out in the last 90 days."],
          ["mid-cycle", "Part way through its cycle. A solid buy if you need one now."],
          ["caution", "Three quarters or more through its cycle, or a new one is rumored within about four months."],
          ["wait", "A new one is announced, rumored within about three months, or this one is past its usual update time."],
        ].map(([verdict, text]) => (
          <div key={verdict}>
            <dt>
              <span className={`verdict-pill verdict-${verdict}`}>
                <VerdictIcon verdict={verdict} />
                {VERDICT_LABELS[verdict]}
              </span>
            </dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
      <p>This is a guide based on patterns. Apple does not promise release dates, and rumors can be wrong.</p>

      <h3>Where the facts come from</h3>
      <ul>
        <li>Release dates and features come mainly from Apple's own announcements and pages, linked on product pages.</li>
        <li>Anything unconfirmed is labelled Rumored, with its source.</li>
        <li>Prices are in US dollars and are checked daily against Apple's US store.</li>
        <li>Refurbished deals are refreshed daily from Apple's refurbished store.</li>
        <li>We do not lab-test products. Specs come from Apple's published information.</li>
      </ul>

      <h3>How the site makes money</h3>
      <p>
        {AMAZON_STATEMENT} If you buy through an Amazon link we may earn a commission at no extra cost to you. It never
        changes the advice or the order of deals. There are no display ads.
      </p>

      <h3>Who is behind it</h3>
      <p>
        Apple Blueprints was created by{" "}
        <a className="external-text-link" href="https://www.fatheennizam.com/" target="_blank" rel="noopener noreferrer">
          Fatheen Nizam
          <span className="visually-hidden"> (opens in a new tab)</span>
        </a>
        . It is independent and not affiliated with or endorsed by Apple.
      </p>
      <p>
        Spotted a mistake? Email{" "}
        <a className="external-text-link" href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </a>
        .
      </p>
    </div>
  );
}
