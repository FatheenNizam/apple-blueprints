export const AFFILIATE_REL = "sponsored nofollow noopener noreferrer";
export const STANDARD_REL = "noopener noreferrer";

export function getAffiliateProgram(affiliates, retailerId) {
  const programs = affiliates?.programs ?? [];
  return programs.find((program) => program.retailerId === retailerId) ?? null;
}

export function isApprovedAffiliateProgram(program) {
  return Boolean(
    program &&
      program.status === "approved" &&
      (program.linkTemplate || program.partnerTag),
  );
}

function applyLinkTemplate(template, directUrl, partnerTag) {
  return String(template)
    .replaceAll("{url}", encodeURIComponent(directUrl))
    .replaceAll("{rawUrl}", directUrl)
    .replaceAll("{partnerTag}", partnerTag ? encodeURIComponent(partnerTag) : "");
}

export function buildOutboundDealUrl(directUrl, { retailerId, affiliates } = {}) {
  const url = String(directUrl || "").trim();
  const program = getAffiliateProgram(affiliates, retailerId);
  const isAffiliate = isApprovedAffiliateProgram(program);

  if (!url) {
    return { href: "", rel: STANDARD_REL, isAffiliate: false };
  }

  if (!isAffiliate) {
    return { href: url, rel: STANDARD_REL, isAffiliate: false };
  }

  if (program.linkTemplate) {
    return {
      href: applyLinkTemplate(program.linkTemplate, url, program.partnerTag),
      rel: AFFILIATE_REL,
      isAffiliate: true,
    };
  }

  try {
    const parsed = new URL(url);
    if (program.partnerTag) {
      parsed.searchParams.set("tag", program.partnerTag);
    }
    return { href: parsed.toString(), rel: AFFILIATE_REL, isAffiliate: true };
  } catch {
    return { href: url, rel: STANDARD_REL, isAffiliate: false };
  }
}
