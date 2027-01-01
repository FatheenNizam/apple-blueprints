import React from "react";
import {
  Calendar,
  CalendarClock,
  Clock,
  Download,
  Gift,
  Lightbulb,
  ListChecks,
  Package,
  PiggyBank,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
  Undo2,
} from "lucide-react";
import { Link } from "react-router-dom";

import { AFFILIATE_REL } from "./affiliates";
import { AMAZON_LABEL, AMAZON_STATEMENT, trackAmazonClick } from "./amazonLink";
import { getProductDetailPath } from "./catalogView";
import articles from "./generated/news-articles.js";
import { imageVariant } from "./imageUrl";
import { NEWS_PATH } from "./newsData";
import { formatRelativeDate } from "./newsDate";
import { parseBody, tldrLines } from "./newsSections";
import { NotFound } from "./NotFound";
import { formatCatalogDate } from "./releaseCycle";
import { VerdictIcon } from "./VerdictIcon";
import { TextWithExternalIcon } from "./ExternalLinkIcon";
import { CurrentPrice, ReferencePrice, SavingsBadge } from "./DealPrice";
import { PriceText } from "./PriceText.jsx";

const KINDS = {
  advice: { label: "Buying advice", Icon: ShoppingBag },
  deals: { label: "Deals", Icon: Tag },
  rumor: { label: "Rumors", Icon: CalendarClock },
  news: { label: "Apple news", Icon: Sparkles },
};
const TONE_ICONS = { tip: Lightbulb, new: Sparkles, deal: Tag, soon: CalendarClock };
// One for each name in SECTION_ICONS.
const SECTION_ICON = {
  gift: Gift,
  return: Undo2,
  package: Package,
  checklist: ListChecks,
  time: Clock,
  shop: ShoppingBag,
  savings: PiggyBank,
  security: ShieldCheck,
  settings: Settings,
  download: Download,
  idea: Lightbulb,
};
const FAMILY_ORDER = ["iPhone", "Mac", "iPad", "Watch", "More"];
// A long list of products is easier to scan with families kept together.
const GROUP_FROM = 7;

// Heights to fetch for 1x, 2x and 3x screens, matched to how tall the picture is drawn.
const TINY_PICTURE = [88, 180, 180]; // 56px thumbnails
const SMALL_PICTURE = [180, 220, 300]; // up to 96px tall
const MEDIUM_PICTURE = [180, 300, 360]; // 140px
const LARGE_PICTURE = [220, 360, 720]; // 180px
const OWN_PICTURE = [220, 720, 720]; // a story's own picture, up to 240px tall
const SOLO_PICTURE = [300, 720, 720]; // one product on its own, up to 360px tall

// Decorative unless described: the names are written next to or below the product pictures.
function Picture({ src, heights = SMALL_PICTURE, alt = "" }) {
  const [one, two, three] = heights.map((h) => imageVariant(src, { h }));
  return <img src={one} srcSet={`${two} 2x, ${three} 3x`} alt={alt} />;
}

// The banner at the top of a card: the story's own picture, or the first few products in the article.
function Banner({ products, heights, picture, alt }) {
  if (picture) {
    return (
      <div className="news-banner news-banner-single">
        <Picture src={picture} heights={OWN_PICTURE} alt={alt} />
      </div>
    );
  }
  const pictured = products.filter((product) => product.image).slice(0, 4);
  if (!pictured.length) return null;
  return (
    <div className={pictured.length === 1 ? "news-banner news-banner-solo" : "news-banner"}>
      {pictured.map((product) => (
        <Picture key={product.slug} src={product.image} heights={pictured.length === 1 ? SOLO_PICTURE : heights} />
      ))}
    </div>
  );
}

// How long ago, then the kind.
function Meta({ article }) {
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
      <time dateTime={article.date}>{formatRelativeDate(article.date)}</time>
    </span>
  );
  return (
    <p className="news-meta">
      {date}
      {chip}
    </p>
  );
}

// The price line and the coloured line under it, which depend on what the section is about.
function cardLines(product, tone) {
  if (tone === "deal") return [product.price, "Sold out for now"];
  if (product.replaced) return [product.price, "Newer model is out"];
  if (tone === "soon") return [product.price, product.rumored ? "Not confirmed by Apple" : "Announced by Apple"];
  if (tone === "wait") return [product.price, product.upcoming || "No date rumored yet"];
  // Under "Maybe wait" the text gives the timing; a product without a dated successor gets no line.
  return [product.price, tone === "caution" ? product.upcoming : ""];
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

// Everything about one product, so the article can be read without leaving it.
function WriteUp({ product, tone, shop, said }) {
  const [price, note] = cardLines(product, tone);
  const features = product.features ?? [];
  const more = (
    <Link className="news-item-link" to={getProductDetailPath(product.slug)}>
      Full product details<span className="visually-hidden"> for {product.name}</span>
    </Link>
  );
  return (
    <li className="news-item">
      <div className="news-item-head">
        {product.image && <Picture src={product.image} heights={TINY_PICTURE} />}
        <div>
          <h4>
            {/* Its ::after covers the picture too, so picture and name are one link and one tab stop. */}
            <Link className="card-link" to={getProductDetailPath(product.slug)}>
              {product.name}
            </Link>
          </h4>
          {tone === "deal" && product.deal ? (
            <p className="news-fine news-deal-price">
              Refurbished from <CurrentPrice deal={product.deal} className="news-deal-amount" />
              <ReferencePrice deal={product.deal} />
              <SavingsBadge deal={product.deal} />
            </p>
          ) : (
            price && (
              <p className="news-fine">
                <PriceText>{price}</PriceText>
                {note ? ` · ${note}` : ""}
              </p>
            )
          )}
        </div>
      </div>
      {product.description && !said.includes(product.description) && <p>{product.description}</p>}
      {features.length > 0 ? (
        <details>
          <summary>
            {product.rumored ? "Rumored features" : "Key features"}
            <span className="visually-hidden"> of {product.name}</span>
          </summary>
          <ul>
            {features.map((feature) => (
              <li key={feature}>{feature}</li>
            ))}
          </ul>
          {more}
        </details>
      ) : (
        more
      )}
      {shop && product.amazon && <AmazonButton product={product} />}
    </li>
  );
}

function WriteUps({ products, tone, shop, said = [] }) {
  return (
    <ul className="news-items">
      {products.map((product) => (
        <WriteUp key={product.slug} product={product} tone={tone} shop={shop} said={said} />
      ))}
    </ul>
  );
}

function ToneIcon({ tone, icon }) {
  const Icon = SECTION_ICON[icon] ?? TONE_ICONS[tone];
  return Icon ? <Icon aria-hidden="true" focusable="false" /> : <VerdictIcon verdict={tone} />;
}

const sectionId = (index) => `news-section-${index}`;

function jumpTo(id) {
  const target = document.getElementById(id);
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ behavior: calm ? "auto" : "smooth" });
}

// The whole article in a few lines. Each label jumps to its part of the story.
function Tldr({ sections, products }) {
  const lines = tldrLines(sections, products);
  if (!lines.length) return null;
  return (
    <section className="news-tldr" aria-labelledby="news-tldr-title">
      <h3 id="news-tldr-title">TL;DR</h3>
      <ul>
        {lines.map(({ index, tone, icon, label, text }) => (
          <li key={index} className={`news-tone-${tone}`}>
            <ToneIcon tone={tone} icon={icon} />
            <p>
              <button type="button" onClick={() => jumpTo(sectionId(index))}>
                {label}
              </button>{" "}
              {text}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

// A picture inside a section. Our own graphics have one file for each theme, and CSS shows the one that
// matches. A picture from another site is a single file, and its credit links to the page it came from.
function Figure({ name, alt, caption, source }) {
  const single = name.includes(".");
  return (
    <figure className={single ? "news-figure news-figure-wide" : "news-figure"}>
      {single ? (
        <img src={`/figures/${name}`} alt={alt} />
      ) : (
        ["light", "dark"].map((theme) => (
          <img key={theme} className={`news-figure-${theme}`} src={`/figures/${name}-${theme}.svg`} alt={alt} />
        ))
      )}
      <figcaption className="news-fine">
        {source ? (
          <a className="external-text-link" href={source} target="_blank" rel="noopener noreferrer">
            <TextWithExternalIcon text={caption} />
            <span className="visually-hidden"> (opens in a new tab)</span>
          </a>
        ) : (
          caption
        )}
      </figcaption>
    </figure>
  );
}

function Section({ id, section, products, shop }) {
  const listed = section.products.map((slug) => products.find((product) => product.slug === slug)).filter(Boolean);
  // A long list is easier to scan with families kept together. Short lists and deals keep their
  // order, which can be by price or by saving.
  const shown =
    listed.length < GROUP_FROM || section.tone === "deal"
      ? listed
      : [...listed].sort((a, b) => FAMILY_ORDER.indexOf(a.family) - FAMILY_ORDER.indexOf(b.family));
  return (
    <section id={id} tabIndex={-1} className={`news-block news-tone-${section.tone}`}>
      <h3>
        <span className="news-badge">
          <ToneIcon tone={section.tone} icon={section.icon} />
        </span>
        {section.title}
      </h3>
      {section.paragraphs.map((text, index) => (
        // The text never reorders, and two paragraphs can read the same.
        <p key={index}>{text}</p>
      ))}
      {section.figures?.map((figure) => (
        <Figure key={figure.name} {...figure} />
      ))}
      {/* Said next to the Amazon links, before the first one. */}
      {shop && shown.some((product) => product.amazon) && <p className="news-fine">{AMAZON_STATEMENT}</p>}
      {shown.length > 0 && <WriteUps products={shown} tone={section.tone} shop={shop} said={section.paragraphs} />}
    </section>
  );
}

// The picture at the top of the story: its own, or the products with a caption naming them.
function LeadPicture({ article: { products, picture, pictureAlt } }) {
  if (picture) {
    return (
      <figure className="news-lead">
        <Banner picture={picture} alt={pictureAlt} />
      </figure>
    );
  }
  const pictured = products.filter((product) => product.image).slice(0, 4);
  if (!pictured.length) return null;
  const names = new Intl.ListFormat("en-US").format(pictured.map((product) => product.name));
  return (
    <figure className="news-lead">
      <Banner products={pictured} heights={MEDIUM_PICTURE} />
      <figcaption className="news-fine">{names}</figcaption>
    </figure>
  );
}

function MoreStories({ current }) {
  const others = stories.filter((story) => story.slug !== current).slice(0, 4);
  if (!others.length) return null;
  return (
    <aside className="news-more" aria-labelledby="news-more-title">
      <h3 id="news-more-title">More stories</h3>
      <ul>
        {others.map((story) => {
          const image = story.picture ?? story.products.find((product) => product.image)?.image;
          return (
            <li key={story.slug}>
              {image && <Picture src={image} heights={TINY_PICTURE} />}
              <div>
                <Link to={`${NEWS_PATH}/${story.slug}`}>{story.title}</Link>
                <time className="news-fine" dateTime={story.date}>
                  {formatRelativeDate(story.date)}
                </time>
              </div>
            </li>
          );
        })}
      </ul>
      <p>
        <Link to={NEWS_PATH}>All news</Link>
      </p>
    </aside>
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
        {stories.map((article, index) => (
          <li key={article.slug}>
            <Banner
              products={article.products}
              picture={article.picture}
              heights={index === 0 ? LARGE_PICTURE : SMALL_PICTURE}
            />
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
  // Buy or Wait articles offer Amazon under "Good to buy" only: no buy button next to "wait".
  const buyOrWait = isBuyOrWait(sections);
  const { label, Icon } = KINDS[article.kind];
  return (
    <div className="section news-page news-article">
      <article className="news-story">
        <p className="news-fine">
          <Link to={NEWS_PATH}>All news</Link>
        </p>
        <p className={`news-kicker news-chip-${article.kind}`}>
          <Icon aria-hidden="true" focusable="false" />
          {label}
        </p>
        <h2>{article.title}</h2>
        <p className="news-standfirst">{article.summary}</p>
        <p className="news-byline">
          <span>
            By <strong>Apple Blueprints</strong>
          </span>
          <span aria-hidden="true">·</span>
          <time dateTime={article.date}>{formatCatalogDate(article.date)}</time>
        </p>
        <LeadPicture article={article} />
        <Tldr sections={sections} products={article.products} />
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
            <WriteUps products={article.products} />
          </>
        )}
        <p className="news-fine">
          {article.kind === "deals"
            ? "Refurbished prices and stock change daily; the cards show what was on offer at the last site update."
            : "This was true on the date above; product pages show the latest advice and their sources. Rumored dates are not confirmed by Apple."}{" "}
          See <Link to="/how-we-decide">how we decide</Link>.
        </p>
      </article>
      <MoreStories current={article.slug} />
    </div>
  );
}

export function News({ path }) {
  if (path === NEWS_PATH) return <NewsIndex />;
  const article = articles.find((item) => `${NEWS_PATH}/${item.slug}` === path);
  return article ? <Article article={article} /> : <NotFound />;
}
