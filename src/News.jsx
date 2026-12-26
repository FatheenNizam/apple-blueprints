import React from "react";
import { Link } from "react-router-dom";

import { getProductDetailPath } from "./catalogView";
import articles from "./generated/news-articles.js";
import { NEWS_PATH } from "./newsData";
import { NotFound } from "./NotFound";
import { formatCatalogDate } from "./releaseCycle";

function NewsIndex() {
  return (
    <div className="section news-page">
      <h2>What's new</h2>
      <p className="news-lead">Apple announcements and changes to our buy or wait advice.</p>
      {articles.length === 0 && <p>No articles yet.</p>}
      <ul className="news-list">
        {articles.map((article) => (
          <li key={article.slug}>
            <p className="news-fine">{formatCatalogDate(article.date)}</p>
            <h3>
              <Link to={`${NEWS_PATH}/${article.slug}`}>{article.title}</Link>
            </h3>
            <p>{article.summary}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Article({ article }) {
  return (
    <article className="section news-page">
      <p className="news-fine">
        <Link to={NEWS_PATH}>All news</Link>
      </p>
      <h2>{article.title}</h2>
      <p className="news-fine">{formatCatalogDate(article.date)}</p>
      <p className="news-lead">{article.summary}</p>
      {article.body.map((text, index) =>
        // The text never reorders, and two paragraphs can read the same.
        text.startsWith("## ") ? <h3 key={index}>{text.slice(3)}</h3> : <p key={index}>{text}</p>,
      )}
      {article.products.length > 0 && (
        <>
          <h3>In this article</h3>
          <ul>
            {article.products.map((product) => (
              <li key={product.slug}>
                <Link to={getProductDetailPath(product.slug)}>{product.name}</Link>
              </li>
            ))}
          </ul>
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
