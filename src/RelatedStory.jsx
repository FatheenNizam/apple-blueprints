import React from "react";
import { Newspaper } from "lucide-react";
import { Link } from "react-router-dom";

import stories from "./generated/news-related.js";
import { NEWS_PATH } from "./newsData";
import { formatRelativeDate } from "./newsDate";

// A way from a product into the news, next to its buy or wait advice. The whole box opens the story.
export function RelatedStory({ slug }) {
  const story = stories[slug];
  if (!story) return null;
  return (
    <aside className="product-story" aria-label="Related story">
      <Newspaper aria-hidden="true" focusable="false" />
      <p>
        <span>
          Related story · <time dateTime={story.date}>{formatRelativeDate(story.date)}</time>
        </span>
        <Link to={`${NEWS_PATH}/${story.slug}`}>{story.title}</Link>
      </p>
    </aside>
  );
}
