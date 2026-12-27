import React from "react";
import { Calendar, CalendarClock, Lightbulb, ShoppingBag, Sparkles, Tag } from "lucide-react";
import { Link } from "react-router-dom";

import { AFFILIATE_REL } from "./affiliates";
import { AMAZON_LABEL, AMAZON_STATEMENT, trackAmazonClick } from "./amazonLink";
import { getProductDetailPath } from "./catalogView";
import articles from "./generated/news-articles.js";
import { imageVariant } from "./imageUrl";
import { NEWS_PATH } from "./newsData";
import { formatRelativeDate } from "./newsDate";
import { parseBody } from "./newsSections";
import { NotFound } from "./NotFound";
import { formatCatalogDate } from "./releaseCycle";
import { VerdictIcon } from "./VerdictIcon";
import { TextWithExternalIcon } from "./ExternalLinkIcon";

const KINDS = {
  advice: { label: "Buying advice", Icon: ShoppingBag },
  deals: { label: "Deals", Icon: Tag },
  rumor: { label: "Rumors", Icon: CalendarClock },
  news: { label: "Apple news", Icon: Sparkles },
};
const TONE_ICONS = { tip: Lightbulb, new: Sparkles, deal: Tag, soon: CalendarClock };
const JUMP_TONES = ["wait", "caution", "buy", "soon"];
const ANSWERS = { wait: "Wait", caution: "Maybe wait", buy: "Good to buy" };
const FAMILY_ORDER = ["iPhone", "Mac", "iPad", "Watch", "More"];
// A long list of products is easier to scan under family names.
const GROUP_FROM = 7;

// Decorative: the names are written next to or below the pictures.
function Picture({ src }) {
  return <img src={imageVariant(src, { h: 180 })} srcSet={`${imageVariant(src, { h: 360 })} 2x`} alt="" />;
}

// The banner at the top of a card: the first few products in the article.
function Banner({ products }) {
  const pictured = products.filter((product) => product.image).slice(0, 4);
  if (!pictured.length) return null;
  return (
    <div className="news-banner">
      {pictured.map((product) => (
        <Picture key={product.slug} src={product.image} />
      ))}
    </div>
  );
}

// On the list: how long ago, then the kind. An article keeps the full date, which its footnote refers to.
function Meta({ article, onList }) {
  const { label, Icon } = KINDS[article.kind];
  const chip = (
    <span className={`news-chip news-chip-${article.kind}`}>
      <Icon aria-hidden="true" focusable="false" />
      {label}
    </span>
  );
  const date = (
    <span className="news-fine">
      <Calendar aria-hidden="true" focusable="false" />
      <time dateTime={article.date}>
        {onList ? formatRelativeDate(article.date) : formatCatalogDate(article.date)}
      </time>
    </span>
  );
  return (
    <p className="news-meta">
      {onList ? date : chip}
      {onList ? chip : date}
    </p>
  );
}

// The price line and the coloured line under it, which depend on what the section is about.
function cardLines(product, tone) {
  if (tone === "deal") {
    return product.deal
      ? [`Refurbished from $${product.deal.price.toLocaleString("en-US")}`, `Save up to ${product.deal.percent}%`]
      : [product.price, "Sold out for now"];
  }
  if (product.replaced) return [product.price, "Newer model is out"];
  if (tone === "soon") return [product.price, product.rumored ? "Not confirmed by Apple" : "Announced by Apple"];
  const waiting = tone === "wait" || tone === "caution";
  return [product.price, waiting ? product.upcoming || "No date rumored yet" : ""];
}

function AmazonButton({ product }) {
  return (
    <a
      className="news-tile-amazon"
      href={product.amazon}
      target="_blank"
      rel={AFFILIATE_REL}
      onClick={() => trackAmazonClick({ fields: { slug: product.slug } }, "news")}
    >
      <TextWithExternalIcon text={AMAZON_LABEL} />
      <span className="visually-hidden">
        {" "}
        for {product.name} (opens in a new tab)
      </span>
    </a>
  );
}

function Tiles({ products, tone, shop }) {
  return (
    <ul className="news-tiles">
      {products.map((product) => {
        const [price, note] = cardLines(product, tone);
        return (
          <li key={product.slug}>
            <Link to={getProductDetailPath(product.slug)}>
              {product.image && <Picture src={product.image} />}
              <span className="news-tile-name">{product.name}</span>
              {price && <span className="news-tile-price">{price}</span>}
              {note && <span className="news-tile-note">{note}</span>}
            </Link>
            {shop && product.amazon && <AmazonButton product={product} />}
          </li>
        );
      })}
    </ul>
  );
}

function ToneIcon({ tone }) {
  const Icon = TONE_ICONS[tone];
  return Icon ? <Icon aria-hidden="true" focusable="false" /> : <VerdictIcon verdict={tone} />;
}

const sectionId = (index) => `news-section-${index}`;

function jumpTo(id) {
  const target = document.getElementById(id);
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ behavior: calm ? "auto" : "smooth" });
}

// The article's answer in one line: how many are under each heading.
function QuickAnswer({ sections }) {
  const answers = sections
    .map((section, index) => ({ ...section, index }))
    .filter((section) => JUMP_TONES.includes(section.tone) && section.products.length > 0);
  if (answers.length < 2) return null;
  // Short verdicts read best; headings are used when several share a colour (budgets, months).
  const distinct = new Set(answers.map(({ tone }) => tone)).size === answers.length;
  return (
    <nav className="news-answers" aria-label="Quick answer">
      {answers.map(({ tone, title, products, index }) => (
        <button key={index} type="button" className={`news-tone-${tone}`} onClick={() => jumpTo(sectionId(index))}>
          <ToneIcon tone={tone} />
          <strong>{products.length}</strong>
          <span>{(distinct && ANSWERS[tone]) || title}</span>
        </button>
      ))}
    </nav>
  );
}

function Section({ id, section, products, shop }) {
  const shown = section.products.map((slug) => products.find((product) => product.slug === slug)).filter(Boolean);
  const families =
    shown.length < GROUP_FROM
      ? []
      : FAMILY_ORDER.map((family) => [family, shown.filter((product) => product.family === family)]).filter(
          ([, members]) => members.length > 0,
        );
  return (
    <section id={id} tabIndex={-1} className={`news-block news-tone-${section.tone}`}>
      <h3>
        <span className="news-badge">
          <ToneIcon tone={section.tone} />
        </span>
        {section.title}
      </h3>
      {section.paragraphs.map((text, index) => (
        // The text never reorders, and two paragraphs can read the same.
        <p key={index}>{text}</p>
      ))}
      {/* Said next to the buttons, before the first one. */}
      {shop && shown.some((product) => product.amazon) && <p className="news-fine">{AMAZON_STATEMENT}</p>}
      {families.length > 0
        ? families.map(([family, members]) => (
            <React.Fragment key={family}>
              <h4>{family}</h4>
              <Tiles products={members} tone={section.tone} shop={shop} />
            </React.Fragment>
          ))
        : shown.length > 0 && <Tiles products={shown} tone={section.tone} shop={shop} />}
    </section>
  );
}

const isBuyOrWait = (sections) => sections.some(({ tone }) => tone === "wait" || tone === "caution");

// The first story gets the big spot: the newest one, and Buy or Wait when several share a date.
const stories = articles
  .map((article) => ({ ...article, lead: isBuyOrWait(parseBody(article.body).sections) }))
  .sort((a, b) => b.date.localeCompare(a.date) || b.lead - a.lead);

function NewsIndex() {
  return (
    <div className="section news-page news-index">
      <header className="news-masthead">
        <h2>What's new</h2>
        <p>Buying advice, refurbished deals, rumored releases and Apple announcements.</p>
      </header>
      {stories.length === 0 && <p>No articles yet.</p>}
      <ul className="news-list">
        {stories.map((article) => (
          <li key={article.slug}>
            <Banner products={article.products} />
            <div className="news-card-text">
              <Meta article={article} onList />
              <h3>
                <Link to={`${NEWS_PATH}/${article.slug}`}>{article.title}</Link>
              </h3>
              <p>{article.summary}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Article({ article }) {
  const { intro, sections } = parseBody(article.body);
  const pictured = sections.some((section) => section.products.length > 0);
  // Buy or Wait articles offer Amazon under "Good to buy" only: no buy button next to "wait".
  const buyOrWait = isBuyOrWait(sections);
  return (
    <article className="section news-page">
      <p className="news-fine">
        <Link to={NEWS_PATH}>All news</Link>
      </p>
      <Meta article={article} />
      <h2>{article.title}</h2>
      <p>{article.summary}</p>
      <QuickAnswer sections={sections} />
      {intro.map((text, index) => (
        <p key={index}>{text}</p>
      ))}
      {sections.map((section, index) => (
        <Section
          key={index}
          id={sectionId(index)}
          section={section}
          products={article.products}
          shop={buyOrWait && section.tone === "buy"}
        />
      ))}
      {!pictured && article.products.length > 0 && (
        <>
          <h3>In this article</h3>
          <Tiles products={article.products} />
        </>
      )}
      <p className="news-fine">
        {article.kind === "deals"
          ? "Refurbished prices and stock change daily; the cards show what was on offer at the last site update."
          : "This was true on the date above; product pages show the latest advice and their sources. Rumored dates are not confirmed by Apple."}{" "}
        See <Link to="/how-we-decide">how we decide</Link>.
      </p>
    </article>
  );
}

export function News({ path }) {
  if (path === NEWS_PATH) return <NewsIndex />;
  const article = articles.find((item) => `${NEWS_PATH}/${item.slug}` === path);
  return article ? <Article article={article} /> : <NotFound />;
}
