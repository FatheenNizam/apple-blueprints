import React from "react";

function IconShell({ children, className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

function AppleMark({ className }) {
  return (
    <IconShell className={className}>
      <path
        fill="currentColor"
        d="M16.37 12.63c.03 3.16 2.77 4.21 2.8 4.22-.02.07-.44 1.5-1.44 2.97-.87 1.27-1.77 2.53-3.19 2.56-1.4.03-1.85-.83-3.45-.83-1.6 0-2.1.8-3.42.86-1.37.05-2.41-1.37-3.29-2.63-1.8-2.6-3.17-7.35-1.33-10.56.92-1.59 2.56-2.6 4.34-2.63 1.35-.03 2.63.91 3.45.91.82 0 2.37-1.13 4-.96.68.03 2.59.27 3.82 2.07-.1.06-2.28 1.33-2.29 3.99zM14.5 4.5c.73-.88 1.22-2.11 1.09-3.33-1.05.04-2.32.7-3.07 1.58-.68.78-1.27 2.03-1.11 3.23 1.17.09 2.36-.59 3.09-1.48z"
      />
    </IconShell>
  );
}

function BestBuyMark({ className }) {
  return (
    <IconShell className={className}>
      <path
        fill="currentColor"
        d="M4.5 6.5h9.2c.4 0 .78.16 1.06.44l4.3 4.3c.59.59.59 1.54 0 2.12l-4.3 4.3a1.5 1.5 0 0 1-1.06.44H4.5A1.5 1.5 0 0 1 3 16.6V8A1.5 1.5 0 0 1 4.5 6.5zm2.1 3.1a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8z"
      />
    </IconShell>
  );
}

function AmazonMark({ className }) {
  return (
    <IconShell className={className}>
      <path
        fill="currentColor"
        d="M6.2 14.6c2.3 1.7 5.1 2.6 8 2.6 1.7 0 3.5-.3 5.1-1 .3-.1.5.2.3.4-1.8 1.6-4.3 2.5-6.9 2.5-3.3 0-6.4-1.2-8.7-3.3-.2-.2 0-.5.2-.4z"
      />
      <path
        fill="currentColor"
        d="M17.9 15.7c-.2-.3.1-.6.4-.5 1.3.4 2.3 1.2 2.5 1.5.2.3-.1.6-.4.5-.7-.2-1.7-.8-2.5-1.5z"
      />
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        d="M7.2 11.2c.4-2.4 2.2-4 4.7-4 2.6 0 4.4 1.6 4.8 4"
      />
    </IconShell>
  );
}

function BhPhotoMark({ className }) {
  return (
    <IconShell className={className}>
      <rect x="3.5" y="5.5" width="17" height="13" rx="2" fill="none" stroke="currentColor" strokeWidth="1.75" />
      <path fill="currentColor" d="M7 9.2h2.1c1.3 0 2.1.7 2.1 1.8 0 .7-.4 1.3-1 1.6.8.3 1.3 1 1.3 1.8 0 1.2-.9 2-2.3 2H7V9.2zm2 2.7c.5 0 .8-.3.8-.7s-.3-.7-.8-.7H8.4v1.4H9zm.2 3c.6 0 .9-.3.9-.8s-.3-.8-.9-.8H8.4v1.6h.8zM13.2 9.2h1.5v2.4h2.1V9.2h1.5v7.2h-1.5v-3.2h-2.1v3.2h-1.5V9.2z" />
    </IconShell>
  );
}

function AdoramaMark({ className }) {
  return (
    <IconShell className={className}>
      <circle cx="12" cy="12" r="8.25" fill="none" stroke="currentColor" strokeWidth="1.75" />
      <path fill="currentColor" d="M12 7.4 15.6 16h-1.7l-.7-1.8H10.8L10.1 16H8.4L12 7.4zm0 3.1-1 2.6h2l-1-2.6z" />
    </IconShell>
  );
}

function WalmartMark({ className }) {
  return (
    <IconShell className={className}>
      <path
        fill="currentColor"
        d="M12 3.4 13.1 8l4.3-1.8-1.8 4.3 4.6 1.1-4.6 1.1 1.8 4.3-4.3-1.8L12 20.6l-1.1-4.6-4.3 1.8 1.8-4.3L3.8 12.4l4.6-1.1-1.8-4.3L10.9 8 12 3.4z"
      />
    </IconShell>
  );
}

function TargetMark({ className }) {
  return (
    <IconShell className={className}>
      <circle cx="12" cy="12" r="8.25" fill="none" stroke="currentColor" strokeWidth="1.75" />
      <circle cx="12" cy="12" r="4.6" fill="none" stroke="currentColor" strokeWidth="1.75" />
      <circle cx="12" cy="12" r="1.7" fill="currentColor" />
    </IconShell>
  );
}

function FallbackMark({ className }) {
  return (
    <IconShell className={className}>
      <rect x="4" y="6" width="16" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="1.75" />
      <path d="M8 12h8" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </IconShell>
  );
}

const RETAILER_MARKS = {
  "apple-refurbished-us": AppleMark,
  "best-buy-us": BestBuyMark,
  "amazon-us": AmazonMark,
  "bhphoto-us": BhPhotoMark,
  "adorama-us": AdoramaMark,
  "walmart-us": WalmartMark,
  "target-us": TargetMark,
};

export function RetailerIcon({ retailerId, className = "retailer-icon" }) {
  const Mark = RETAILER_MARKS[retailerId] || FallbackMark;
  return <Mark className={className} />;
}
