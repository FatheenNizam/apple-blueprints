import React from "react";
import { Calendar, Lightbulb, ShoppingBag, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";

import { getProductDetailPath } from "./catalogView";
import articles from "./generated/news-articles.js";
import { imageVariant } from "./imageUrl";
import { NEWS_PATH } from "./newsData";
import { parseBody } from "./newsSections";
import { NotFound } from "./NotFound";
import { formatCatalogDate } from "./releaseCycle";
import { VerdictIcon } from "./VerdictIcon";

const KINDS = { advice: { label: "Buying advice", Icon: ShoppingBag }, news: { label: "Apple news", Icon: Sparkles } };
const TONE_ICONS = { tip: Lightbulb, new: Sparkles };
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

function Meta({ article }) {
  const { label, Icon } = KINDS[article.kind];
  return (
    <p className="news-meta">
      <span className={`news-chip news-chip-${article.kind}`}>
        <Icon aria-hidden="true" focusable="false" />
        {label}
      </span>
      <span className="news-fine">
        <Calendar aria-hidden="true" focusable="false" />
        {formatCatalogDate(article.date)}
      </span>
    </p>
  );
}

// Where waiting is the advice, say what is known about the next model.
function nextModelNote(product, tone) {
  if (product.replaced) return "Newer model is out";
  if (tone !== "wait" && tone !== "caution") return "";
  return product.upcoming || "No date rumored yet";
}

function Tiles({ products, tone }) {
  return (
    <ul className="news-tiles">
      {products.map((product) => {
        const note = nextModelNote(product, tone);
        return (
          <li key={product.slug}>
            <Link to={getProductDetailPath(product.slug)}>
              {product.image && <Picture src={product.image} />}
              <span className="news-tile-name">{product.name}</span>
              {product.price && <span className="news-tile-price">{product.price}</span>}
              {note && <span className="news-tile-note">{note}</span>}
            </Link>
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

// The article's answer in one line: how many to wait for and how many to buy.
function QuickAnswer({ sections }) {
  const answers = sections
    .map((section, index) => ({ ...section, index }))
    .filter((section) => ANSWERS[section.tone] && section.products.length > 0);
  if (answers.length < 2) return null;
  return (
    <nav className="news-answers" aria-label="Quick answer">
      {answers.map(({ tone, products, index }) => (
        <button key={index} type="button" className={`news-tone-${tone}`} onClick={() => jumpTo(sectionId(index))}>
          <ToneIcon tone={tone} />
          <strong>{products.length}</strong>
          <span>{ANSWERS[tone]}</span>
        </button>
      ))}
    </nav>
  );
}

function Section({ id, section, products }) {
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
      {families.length > 0
        ? families.map(([family, members]) => (
            <React.Fragment key={family}>
              <h4>{family}</h4>
              <Tiles products={members} tone={section.tone} />
            </React.Fragment>
          ))
        : shown.length > 0 && <Tiles products={shown} tone={section.tone} />}
    </section>
  );
}

function NewsIndex() {
  return (
    <div className="section news-page">
      <h2>What's new</h2>
      <p>Apple announcements and changes to our buy or wait advice.</p>
      {articles.length === 0 && <p>No articles yet.</p>}
      <ul className="news-list">
        {articles.map((article) => (
          <li key={article.slug}>
            <Banner products={article.products} />
            <div className="news-card-text">
              <Meta article={article} />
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
        <Section key={index} id={sectionId(index)} section={section} products={article.products} />
      ))}
      {!pictured && article.products.length > 0 && (
        <>
          <h3>In this article</h3>
          <Tiles products={article.products} />
        </>
      )}
      <p className="news-fine">
        This was true on the date above; product pages show the latest advice and their sources. Rumored dates are not
        confirmed by Apple. See <Link to="/how-we-decide">how we decide</Link>.
      </p>
    </article>
  );
}

export function News({ path }) {
  if (path === NEWS_PATH) return <NewsIndex />;
  const article = articles.find((item) => `${NEWS_PATH}/${item.slug}` === path);
  return article ? <Article article={article} /> : <NotFound />;
}
