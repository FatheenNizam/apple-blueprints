import React from "react";
import { Link } from "react-router-dom";

import { AMAZON_LABEL, AMAZON_STATEMENT, getAmazonLink, trackAmazonClick } from "./amazonLink";
import amazonData from "./data/amazon.json";
import affiliates from "./data/affiliates.json";
import { getProductDetailPath } from "./catalogView";
import { CONTACT_EMAIL } from "./contact";
import { GuideLinks } from "./GuideLinks";
import { CHECKED_ON, GUIDES_PATH, HOW_WE_DECIDE_PATH, getGuide, getGuideSlugFromPath } from "./guideData";
import { getProductImageUrl } from "./productFacts";
import { getProductPriceDisplay } from "./productPricing";
import { getProductReleaseCycle, VERDICT_LABELS } from "./releaseCycle";
import { getExploreImageSrc } from "./exploreCatalog";
import { VerdictIcon } from "./VerdictIcon";

export function GuidesIndex() {
  return (
    <div className="section guide-page">
      <h2>Which should I buy?</h2>
      <p className="guide-lead">Short, plain comparisons of the Apple products people most often choose between.</p>
      <GuideLinks />
      <p>
        Comparing something else? Use <Link to="/compare">Compare</Link> to put any products side by side.
      </p>
    </div>
  );
}

function ProductCard({ product, products, name, reasons }) {
  if (!product) {
    return (
      <div className="guide-card">
        <div className="guide-card-picture" />
        <h3>{name}</h3>
        <Reasons name={name} reasons={reasons} />
      </div>
    );
  }

  const { productName, slug } = product.fields;
  const cycle = getProductReleaseCycle(product, products);
  const imageUrl = getProductImageUrl(product);
  const price = getProductPriceDisplay(product).compactLabel;
  const amazon = getAmazonLink(product, affiliates, amazonData.products);

  return (
    <div className="guide-card">
      <div className="guide-card-picture">
        {imageUrl && <img src={getExploreImageSrc(imageUrl)} alt="" width="240" height="180" />}
      </div>
      <h3>
        <Link to={getProductDetailPath(slug)}>{productName}</Link>
      </h3>
      {price && <p className="guide-price">{price}</p>}
      {cycle && (
        <p>
          <span className={`verdict-pill verdict-${cycle.verdict}`}>
            <VerdictIcon verdict={cycle.verdict} />
            {cycle.verdictLabel || VERDICT_LABELS[cycle.verdict]}
          </span>
        </p>
      )}
      {/* A "wait" badge next to a "buy this" answer needs its reason on the same card. */}
      {cycle && ["wait", "caution"].includes(cycle.verdict) && <p className="guide-fine">{cycle.summary.text}</p>}
      <Reasons name={name} reasons={reasons} />
      {amazon && (
        <a
          className="home-button is-secondary guide-buy"
          href={amazon.href}
          target="_blank"
          rel={amazon.rel}
          onClick={() => trackAmazonClick(product, "guide")}
        >
          {AMAZON_LABEL}
          <span className="visually-hidden"> for {productName} (opens in a new tab)</span>
        </a>
      )}
    </div>
  );
}

function Reasons({ name, reasons }) {
  return (
    <>
      <p className="guide-pick">Pick {name} if:</p>
      <ul>
        {reasons.map((reason) => (
          <li key={reason}>{reason}</li>
        ))}
      </ul>
    </>
  );
}

// Said out loud when a newer model replaces one in the guide, before anyone has rewritten the page.
function ReplacedNotice({ items, products }) {
  const replaced = items.filter(
    (product) => product && (product.fields.availability === "discontinued" || getProductReleaseCycle(product, products)?.isSuperseded),
  );
  if (replaced.length === 0) {
    return null;
  }

  return (
    <p className="guide-notice" role="status">
      {replaced.map((product) => product.fields.productName).join(" and ")} has since been replaced by a newer model. Check
      the <Link to="/buyers-guide">Buyer's Guide</Link> before you buy.
    </p>
  );
}

function priceGap(items) {
  if (items.some((product) => !product || product.fields.availability !== "current")) return "";
  const [first, second] = items.map((product) => Number(product.fields.currentPriceUsd || product.fields.startingPrice));
  if (!first || !second || first === second) return "";
  return `$${Math.abs(second - first).toLocaleString("en-US")}`;
}

export function GuidePage({ guide, products }) {
  const items = guide.products.map((slug) => products.find((product) => product.fields.slug === slug));
  const gap = priceGap(items);

  return (
    <article className="section guide-page">
      <p className="guide-back">
        <Link to={GUIDES_PATH}>All comparisons</Link>
      </p>
      <h2>{guide.title}</h2>
      <p className="guide-lead">
        <strong>Short answer:</strong> {guide.answer}
      </p>
      {gap && <p className="guide-gap">The difference in starting price is {gap}.</p>}
      <ReplacedNotice items={items} products={products} />

      <div className="guide-cards">
        {guide.products.map((slug, index) => (
          <ProductCard
            key={slug}
            product={items[index]}
            products={products}
            name={guide.names[index]}
            reasons={guide.reasons[index]}
          />
        ))}
      </div>

      <h3>Side by side</h3>
      <table className="guide-table" role="table">
        <thead role="rowgroup">
          <tr role="row">
            <td role="cell" />
            {guide.names.map((name) => (
              <th key={name} scope="col" role="columnheader">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {guide.rows.map(([label, values]) => (
            <tr key={label} role="row">
              <th scope="row" role="rowheader">
                {label}
              </th>
              {values.map((value, index) => (
                <td key={guide.names[index]} role="cell">
                  {value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {guide.note && <p>{guide.note}</p>}

      <p className="guide-fine">
        Specs checked against Apple on {CHECKED_ON}:{" "}
        {guide.sources.map(([label, url], index) => (
          <React.Fragment key={url}>
            {index > 0 && ", "}
            <a className="external-text-link" href={url} target="_blank" rel="noopener noreferrer">
              {label}
              <span className="visually-hidden"> (opens in a new tab)</span>
            </a>
          </React.Fragment>
        ))}
        . Battery times are Apple's figures. See <Link to={HOW_WE_DECIDE_PATH}>how we decide</Link>.
      </p>
      <p className="guide-fine">{AMAZON_STATEMENT}</p>

      <h3>More comparisons</h3>
      <GuideLinks exclude={guide.slug} />
    </article>
  );
}

export function HowWeDecide() {
  return (
    <div className="section guide-page">
      <h2>How we decide</h2>
      <p className="guide-lead">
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
        <li>We do not lab-test products. Comparisons are built from Apple's published specs.</li>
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

export function Guides({ path, products }) {
  if (path === HOW_WE_DECIDE_PATH) return <HowWeDecide />;
  const guide = getGuide(getGuideSlugFromPath(path));
  return guide ? <GuidePage guide={guide} products={products} /> : <GuidesIndex />;
}
