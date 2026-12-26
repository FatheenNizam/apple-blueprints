import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { BUYERS_GUIDE_PATH, DEALS_PATH, EXPLORE_PATH, TIMELINE_PATH, getProductDetailPath } from "./catalogView";
import { DealCard } from "./Deals";
import { HeroChat, useJokeBesideHeading } from "./HeroChat";
import { NavItemIcon } from "./Navbar";
import { createDefaultDealFilters, filterDeals, sortDeals } from "./dealsCatalog";
import { loadDealsSnapshot } from "./dealsSnapshot";
import { getComingSoonExploreProducts, getExploreImageSrc, getProductCategoryId } from "./exploreCatalog";
import { getProductImageUrl } from "./productFacts";
import { GUIDES_PATH } from "./guideData";
import { GuideLinks } from "./GuideLinks";
import { ProductLineIcon } from "./ProductLineIcon";
import { buildReleaseCycleIndex, VERDICT_LABELS } from "./releaseCycle";
import { VerdictIcon } from "./VerdictIcon";

const PICK_LIMIT = 4;
const ROW_LIMIT = 10;

const ADVICE = [
  { verdict: "buy", text: "It came out recently. Buy with confidence." },
  { verdict: "mid-cycle", text: "Part way through its life. A solid buy if you need one now." },
  { verdict: "caution", text: "An update may be getting close. Wait if you can." },
  { verdict: "wait", text: "A newer one is expected soon, or this one is overdue." },
];

// Takes one product per category first, so a single category cannot fill the whole row.
export function pickByVerdict(groups, verdict, limit = ROW_LIMIT) {
  const perGroup = (groups ?? []).filter((group) => group.id !== "accessories").map((group) =>
    group.subLines.filter((cycle) => cycle.verdict === verdict && cycle.latestProduct),
  );
  const picks = [];
  for (let round = 0; picks.length < limit && perGroup.some((cycles) => cycles[round]); round += 1) {
    perGroup.forEach((cycles) => {
      if (cycles[round] && picks.length < limit) {
        picks.push(cycles[round]);
      }
    });
  }
  return picks;
}

export function Home({ products, groups, isLoading }) {
  const jokeBesideHeading = useJokeBesideHeading();
  const good = useMemo(() => pickByVerdict(groups, "buy"), [groups]);
  const wait = useMemo(() => pickByVerdict(groups, "wait"), [groups]);
  const comingSoon = useMemo(() => getComingSoonExploreProducts(products).slice(0, ROW_LIMIT), [products]);

  return (
    <div className="section home-page">
      <section className="home-hero" aria-labelledby="home-title">
        <p className="home-kicker">Release dates, rumors and deals</p>
        <div className="home-headline">
          <h1 id="home-title">Buy it now, or wait?</h1>
          {jokeBesideHeading && <HeroChat />}
        </div>
        <p className="home-lead">
          Find out if now is a good time to buy your next Apple product.
        </p>
        <div className="home-actions">
          <Link className="home-button" to={BUYERS_GUIDE_PATH}>
            <NavItemIcon url={BUYERS_GUIDE_PATH} />
            Buyer's Guide
          </Link>
          <Link className="home-button is-secondary" to={DEALS_PATH}>
            <NavItemIcon url={DEALS_PATH} />
            Find deals
          </Link>
        </div>
        {groups.length > 0 && (
          <nav className="home-categories" aria-label="What are you shopping for?">
            <h2>What are you shopping for?</h2>
            <ul>
              {groups.map((group) => (
                <li key={group.id}>
                  <Link to={`${BUYERS_GUIDE_PATH}#${group.id}`}>
                    <ProductLineIcon productLine={group.iconProductLine} />
                    <span>{group.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </section>

      {isLoading && (
        <p className="home-loading" role="status">
          Loading today's advice…
        </p>
      )}

      <PickSection
        id="home-good"
        title="Good to buy today"
        intro="Recently released, so you won't be buying just before a replacement."
        help={<LabelHelp />}
        cycles={good}
        products={products}
      />
      <PickSection
        id="home-wait"
        title="Worth waiting on"
        intro="Hold off on these if you can."
        cycles={wait}
        products={products}
      />

      <section className="home-guides" aria-labelledby="home-guides-title">
        <SectionHeading id="home-guides-title" title="Which should I buy?" to={GUIDES_PATH} linkLabel="All comparisons" />
        <GuideLinks />
      </section>

      <HomeDeals products={products} />

      {comingSoon.length > 0 && (
        <ProductRow
          id="home-soon"
          title="Coming next"
          to={EXPLORE_PATH}
          linkLabel="Explore all products"
          intro="Rumored means unconfirmed. Plans and dates can change."
        >
          {comingSoon.map((product) => (
            <li key={product.sys.id}>
              <ProductTile
                to={getProductDetailPath(product.fields.slug, EXPLORE_PATH)}
                imageUrl={getProductImageUrl(product)}
                name={product.fields.productName}
                verdict="upcoming"
                label={VERDICT_LABELS[product.fields.status]}
              />
            </li>
          ))}
        </ProductRow>
      )}

      <p className="home-intro">
        Want the full history? See every product by year on the <Link to={TIMELINE_PATH}>Timeline</Link>.
      </p>
    </div>
  );
}

// Opens in place, so nobody loses their spot on the page to look up a label.
function LabelHelp() {
  return (
    <details className="home-labels">
      <summary>What do the labels mean?</summary>
      <dl className="home-advice">
        {ADVICE.map(({ verdict, text }) => (
          <div key={verdict}>
            <dt>
              <span className={`verdict-pill verdict-${verdict}`}><VerdictIcon verdict={verdict} />{VERDICT_LABELS[verdict]}</span>
            </dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

function SectionHeading({ id, title, to, linkLabel, children }) {
  return (
    <div className="home-section-heading">
      <h2 id={id}>{title}</h2>
      {(to || children) && (
        <div className="home-section-actions">
          {to && (
            <Link className="home-section-link" to={to}>
              {linkLabel}
            </Link>
          )}
          {children}
        </div>
      )}
    </div>
  );
}

function PickSection({ id, title, intro, help, cycles, products }) {
  if (cycles.length === 0) {
    return null;
  }

  return (
    <ProductRow id={id} title={title} to={BUYERS_GUIDE_PATH} linkLabel="See the full guide" intro={intro} help={help}>
      {cycles.map((cycle) => {
        const { slug, name, priceLabel } = cycle.latestProduct;
        const product = products.find((item) => item.fields.slug === slug);
        return (
          <li key={slug}>
            <ProductTile
              to={getProductDetailPath(slug, BUYERS_GUIDE_PATH)}
              imageUrl={getProductImageUrl(product)}
              name={name}
              price={priceLabel}
              verdict={cycle.verdict}
              label={cycle.verdictLabel}
            />
          </li>
        );
      })}
    </ProductRow>
  );
}

// A side-scrolling list: swipe, trackpad, Tab or the arrow buttons. It never moves by itself.
export function ProductRow({ id, title, to, linkLabel, intro, help, children }) {
  const listRef = useRef(null);
  const [edges, setEdges] = useState({ scrollable: false, atStart: true, atEnd: true });
  const count = React.Children.count(children);

  useEffect(() => {
    const list = listRef.current;
    const update = () => {
      const max = list.scrollWidth - list.clientWidth;
      const next = { scrollable: max > 1, atStart: list.scrollLeft <= 1, atEnd: list.scrollLeft >= max - 1 };
      setEdges((current) => (Object.keys(next).every((key) => current[key] === next[key]) ? current : next));
    };
    update();
    list.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(list);
    return () => {
      list.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, [count]);

  const move = (direction) => {
    const list = listRef.current;
    const gap = parseFloat(getComputedStyle(list).columnGap) || 0;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Move by whole cards only, so the cut-off card is never skipped.
    const card = list.firstElementChild.getBoundingClientRect().width + gap;
    const step = Math.max(1, Math.floor((list.clientWidth + gap) / card)) * card;
    list.scrollBy({ left: direction * step, behavior: reduceMotion ? "auto" : "smooth" });
  };

  // Tabbing onto a cut-off card brings it fully into view. Clicks are left alone,
  // so the card does not move out from under the pointer.
  const showFocused = ({ target }) => {
    if (!target.matches(":focus-visible")) return;
    const box = listRef.current.getBoundingClientRect();
    const card = target.closest("li");
    const rect = card.getBoundingClientRect();
    if (rect.left < box.left || rect.right > box.right) {
      // Sideways only, so the page does not move when a popup hands focus back.
      listRef.current.scrollBy({ left: rect.left - box.left - 6, behavior: "auto" });
    }
  };

  const listId = `${id}-list`;
  // aria-disabled rather than disabled, so keyboard focus stays on the button at either end.
  const arrow = (direction, label, Icon, isOff) => (
    <button
      type="button"
      className="home-scroll-button"
      aria-label={`${label} products: ${title}`}
      aria-controls={listId}
      aria-disabled={isOff}
      onClick={() => !isOff && move(direction)}
    >
      <Icon size={20} aria-hidden="true" />
    </button>
  );

  return (
    <section className="home-section" aria-labelledby={id}>
      <SectionHeading id={id} title={title} to={to} linkLabel={linkLabel}>
        {edges.scrollable && (
          <div className="home-scroll-buttons">
            {arrow(-1, "Previous", ChevronLeft, edges.atStart)}
            {arrow(1, "Next", ChevronRight, edges.atEnd)}
          </div>
        )}
      </SectionHeading>
      {intro && <p className="home-intro">{intro}</p>}
      <ul id={listId} ref={listRef} className="home-row" onFocus={showFocused}>
        {children}
      </ul>
      {help}
    </section>
  );
}

function ProductTile({ to, imageUrl, name, price, verdict, label }) {
  return (
    <Link className="home-tile" to={to}>
      <span className="home-tile-image">
        {imageUrl && <img src={getExploreImageSrc(imageUrl)} alt="" width="220" height="150" loading="lazy" />}
      </span>
      <span className="home-tile-name">{name.replace(/-/g, "\u2011")}</span>
      {price && <span className="home-tile-price">{price}</span>}
      <span className={`verdict-pill verdict-${verdict}`}><VerdictIcon verdict={verdict} />{label}</span>
    </Link>
  );
}

function HomeDeals({ products }) {
  const [snapshot, setSnapshot] = useState(null);

  useEffect(() => {
    loadDealsSnapshot()
      .then(setSnapshot)
      .catch(() => setSnapshot(null));
  }, []);

  const productsBySlug = useMemo(() => new Map(products.map((item) => [item.fields.slug, item])), [products]);
  const deals = useMemo(() => {
    const cycleIndex = buildReleaseCycleIndex(products);
    const filters = createDefaultDealFilters();
    const categoryOf = (deal) => getProductCategoryId(productsBySlug.get(deal.productSlug));
    const sorted = sortDeals(
      filterDeals(snapshot?.deals, filters, { productsBySlug, cycleIndex }),
      filters.sort,
      { productsBySlug, catalogProducts: products },
    );
    // One offer per category, keeping the highest ranked, so one product family cannot fill the row.
    return sorted
      .filter((deal, index) => sorted.findIndex((other) => categoryOf(other) === categoryOf(deal)) === index)
      .slice(0, PICK_LIMIT);
  }, [products, productsBySlug, snapshot]);

  if (products.length === 0 || deals.length === 0) {
    return null;
  }

  return (
    <section className="home-section" aria-labelledby="home-deals">
      <SectionHeading id="home-deals" title="Verified deals" to={DEALS_PATH} linkLabel="See all deals" />
      <p className="home-intro">
        {snapshot.generatedAt && `Last checked ${formatDistanceToNow(new Date(snapshot.generatedAt), { addSuffix: true })}. `}
        {snapshot.affiliates?.disclosure}
      </p>
      <ul className="deals-grid">
        {deals.map((deal) => (
          <li key={deal.dealId}>
            <DealCard
              deal={deal}
              product={productsBySlug.get(deal.productSlug)}
              retailer={snapshot.retailers?.find((item) => item.retailerId === deal.retailerId)}
              affiliates={snapshot.affiliates}
              pathname={DEALS_PATH}
              search=""
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
