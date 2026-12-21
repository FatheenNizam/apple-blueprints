import React, { useEffect, useState, useRef } from "react";
import { MonthCard } from "./MonthCard";
import { StatusLegend } from "./StatusLegend";

export function YearCard({ months, year, showLegend = false }) {
  const currentYear = new Date().getFullYear();
  const isPastYear = year < currentYear;

  const [showMonths, setShowMonths] = useState(true);
  const [isHidden, setIsHidden] = useState(false);
  const yearLabelRef = useRef(null);
  const yearLabelTextRef = useRef(null);

  const handleYearClick = () => {
    if (showMonths) {
      setTimeout(() => {
        setIsHidden(true);
      }, 200);
    } else {
      setIsHidden(false);
    }

    setShowMonths((prevShowMonths) => !prevShowMonths);
  };

  useEffect(() => {
    if (!showMonths) {
      const yearLabelElement = yearLabelRef.current;
      yearLabelElement.style.position = "static";
      yearLabelElement.style.border = "none";
      yearLabelElement.style.backdropFilter = "";
      yearLabelElement.style.webkitBackdropFilter = "";
      return;
    } else {
      yearLabelRef.current.style.position = "sticky";
    }

    const handleScroll = () => {
      const yearLabelElement = yearLabelRef.current;
      const yearLabelTextElement = yearLabelTextRef.current;
      const rootElement = document.documentElement;
      const computedStyle = getComputedStyle(rootElement);
      const blurValue = computedStyle.getPropertyValue("--blur-value").trim();

      const isSticky =
        yearLabelElement.getBoundingClientRect().top <=
        parseInt(getComputedStyle(yearLabelElement).getPropertyValue("top"));

      if (isSticky) {
        yearLabelElement.style.backdropFilter = `saturate(200%) blur(${blurValue})`;
        yearLabelElement.style.webkitBackdropFilter = `saturate(200%) blur(${blurValue})`;
        yearLabelElement.style.border = "1px solid var(--border)";
        yearLabelTextElement.style.margin =
          "calc(var(--border-radius) / 2) 0 calc(var(--border-radius) / 2) var(--border-radius)";
      } else {
        yearLabelElement.style.backdropFilter = "";
        yearLabelElement.style.webkitBackdropFilter = "";
        yearLabelElement.style.border = "";
        yearLabelTextElement.style.margin = "0 0 0 var(--border-radius)";
      }
    };

    window.addEventListener("scroll", handleScroll);

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, [showMonths]);

  return (
    <div className="year-card">
      <div ref={yearLabelRef} className={`year-label-wrapper ${showLegend ? "has-status-legend" : ""}`}>
        <button
          id={year}
          type="button"
          className="year-label-toggle"
          aria-expanded={showMonths}
          aria-controls={`months-${year}`}
          aria-label={`Toggle months for ${year}`}
          onClick={handleYearClick}
        >
          <h2 ref={yearLabelTextRef} className={`year-label-text ${isPastYear ? "" : "text-highlight"} `}>
            {year}&nbsp;&nbsp;
          </h2>
          <i
            className={`${isPastYear ? "" : "text-highlight"} year-label-arrow ${
              showMonths ? "rotate-90 minimize" : ""
            } fa-solid fa-chevron-right`}
          ></i>
        </button>
        {showLegend && <StatusLegend />}
      </div>
      <div
        id={`months-${year}`}
        className={`month-card-container ${showMonths ? "expanded" : "collapsed"} ${isHidden ? "hidden" : ""}`}
      >
        {months.map(({ name, products }) => (
          <MonthCard key={name ?? "unknown"} month={name} products={products} year={year} showMonths={showMonths} />
        ))}
      </div>
    </div>
  );
}
