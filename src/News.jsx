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

function Tiles({ products }) {
  return (
    <ul className="news-tiles">
      {products.map((product) => (
        <li key={product.slug}>
          <Link to={getProductDetailPath(product.slug)}>
            {product.image && <Picture src={product.image} />}
            <span>{product.name}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Section({ section, products }) {
  const Icon = TONE_ICONS[section.tone];
  const shown = section.products.map((slug) => products.find((product) => product.slug === slug)).filter(Boolean);
  return (
    <section className={`news-block news-tone-${section.tone}`}>
      <h3>
        <span className="news-badge">
          {Icon ? <Icon aria-hidden="true" focusable="false" /> : <VerdictIcon verdict={section.tone} />}
        </span>
        {section.title}
      </h3>
      {section.paragraphs.map((text, index) => (
        // The text never reorders, and two paragraphs can read the same.
        <p key={index}>{text}</p>
      ))}
      {shown.length > 0 && <Tiles products={shown} />}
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
      <Banner products={article.products} />
      {intro.map((text, index) => (
        <p key={index}>{text}</p>
      ))}
      {sections.map((section, index) => (
        <Section key={index} section={section} products={article.products} />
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
