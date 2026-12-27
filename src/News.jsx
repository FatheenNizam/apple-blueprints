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

// Heights to fetch for 1x, 2x and 3x screens, matched to how tall the picture is drawn.
const TINY_PICTURE = [88, 180, 180]; // 56px thumbnails
const SMALL_PICTURE = [180, 220, 300]; // up to 96px tall
const MEDIUM_PICTURE = [180, 300, 360]; // 140px
const LARGE_PICTURE = [220, 360, 720]; // 180px

// Decorative: the names are written next to or below the pictures.
function Picture({ src, heights = SMALL_PICTURE }) {
  const [one, two, three] = heights.map((h) => imageVariant(src, { h }));
  return <img src={one} srcSet={`${two} 2x, ${three} 3x`} alt="" />;
}

// The banner at the top of a card: the first few products in the article.
function Banner({ products, heights }) {
  const pictured = products.filter((product) => product.image).slice(0, 4);
  if (!pictured.length) return null;
  return (
    <div className="news-banner">
      {pictured.map((product) => (
        <Picture key={product.slug} src={product.image} heights={heights} />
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
    <ul className={shop ? "news-tiles news-tiles-shop" : "news-tiles"}>
      {products.map((product) => {
        const [price, note] = cardLines(product, tone);
        return (
          <li key={product.slug}>
            <Link to={getProductDetailPath(product.slug)}>
              {product.image && <Picture src={product.image} heights={TINY_PICTURE} />}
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
    <nav className="news-glance" aria-label="Quick answer">
      <p aria-hidden="true">At a glance</p>
      <div className="news-answers">
        {answers.map(({ tone, title, products, index }) => (
          <button key={index} type="button" className={`news-tone-${tone}`} onClick={() => jumpTo(sectionId(index))}>
            <ToneIcon tone={tone} />
            <strong>{products.length}</strong>
            <span>{(distinct && ANSWERS[tone]) || title}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}

// "A, B, C and 2 more", each name leading to its product.
function Names({ products, max = 3 }) {
  const named = products.slice(0, max);
  const more = products.length - named.length;
  return named.map((product, index) => (
    <React.Fragment key={product.slug}>
      {index > 0 && (index === named.length - 1 && !more ? " and " : ", ")}
      <Link to={getProductDetailPath(product.slug)}>{product.name}</Link>
      {more > 0 && index === named.length - 1 && ` and ${more} more`}
    </React.Fragment>
  ));
}

// A sentence of the story for a section, written from the same facts as its cards.
function SectionStory({ tone, products }) {
  if (tone === "deal") {
    const [best] = products.filter((product) => product.deal).sort((a, b) => b.deal.percent - a.deal.percent);
    return best ? (
      <p>
        The biggest saving in this list is on <Names products={[best]} />, refurbished from $
        {best.deal.price.toLocaleString("en-US")}, up to {best.deal.percent}% off.
      </p>
    ) : null;
  }
  if (tone === "soon") {
    return (
      <p>
        On the way: <Names products={products} />.
      </p>
    );
  }
  if (tone === "buy") {
    const prices = products.map((product) => Number(product.price?.match(/\$([\d,]+)/)?.[1].replace(/,/g, "")));
    const lowest = Math.min(...prices.filter(Boolean));
    return (
      <p>
        This includes <Names products={products} />.
        {Number.isFinite(lowest) && ` Prices start at $${lowest.toLocaleString("en-US")}.`}
      </p>
    );
  }
  if (tone === "wait" || tone === "caution") {
    const dates = new Set(products.map((product) => product.upcoming.match(/^New one rumored (.+)$/)?.[1]));
    const [date] = dates;
    return (
      <p>
        This covers <Names products={products} />.
        {dates.size === 1 && date && ` ${products.length > 1 ? "New models are" : "A new model is"} rumored for ${date}.`}
      </p>
    );
  }
  return null;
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
          <ToneIcon tone={section.tone} />
        </span>
        {section.title}
      </h3>
      {section.paragraphs.map((text, index) => (
        // The text never reorders, and two paragraphs can read the same.
        <p key={index}>{text}</p>
      ))}
      {shown.length > 0 && <SectionStory tone={section.tone} products={shown} />}
      {/* Said next to the Amazon links, before the first one. */}
      {shop && shown.some((product) => product.amazon) && <p className="news-fine">{AMAZON_STATEMENT}</p>}
      {shown.length > 0 && <Tiles products={shown} tone={section.tone} shop={shop} />}
    </section>
  );
}

// The picture at the top of the story, with a caption naming what is in it.
function LeadPicture({ products }) {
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
          const image = story.products.find((product) => product.image)?.image;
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
            <Banner products={article.products} heights={index === 0 ? LARGE_PICTURE : SMALL_PICTURE} />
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
        <LeadPicture products={article.products} />
        {intro.map((text, index) => (
          <p key={index}>{text}</p>
        ))}
        <QuickAnswer sections={sections} />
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
      <MoreStories current={article.slug} />
    </div>
  );
}

export function News({ path }) {
  if (path === NEWS_PATH) return <NewsIndex />;
  const article = articles.find((item) => `${NEWS_PATH}/${item.slug}` === path);
  return article ? <Article article={article} /> : <NotFound />;
}
