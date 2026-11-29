// Shared helpers for fetch.mjs and build.mjs (no dependencies; Node 18+).

// ticker -> [company, CIK, month in which the fiscal year ends]
export const COMPANIES = {
  aapl: ["Apple", "320193", 9],
  amzn: ["Amazon", "1018724", 12],
  goog: ["Alphabet", "1652044", 12],
  meta: ["Meta", "1326801", 12],
  msft: ["Microsoft", "789019", 6],
  nvda: ["Nvidia", "1045810", 1],
};

export const SEGMENT = "us-gaap:StatementBusinessSegmentsAxis";
export const PRODUCT = "srt:ProductOrServiceAxis";
export const MSFT_CLOUD = "msft:ProductsOrServicesSecondaryCategorizationAxis";
// Revenue concepts, in order of preference when a filing tags the same figure twice
export const CONCEPTS = ["RevenueFromContractWithCustomerExcludingAssessedTax", "Revenues", "SalesRevenueNet", "RevenueFromContractWithCustomerIncludingAssessedTax"];

export const accNoDash = (acc) => acc.replace(/-/g, "");
export const filingBase = (cik, acc) => `https://www.sec.gov/Archives/edgar/data/${cik}/${accNoDash(acc)}`;

const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
export function unescape(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === "#") {
      const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return NAMED[e.toLowerCase()] ?? m;
  });
}

// Attributes of an XML start tag as an object (namespace prefixes kept).
export function attrs(s) {
  const out = {};
  for (const [, k, , v1, v2] of s.matchAll(/([\w:.-]+)\s*=\s*("([^"]*)"|'([^']*)')/g)) out[k] = unescape(v1 ?? v2);
  return out;
}

// Minimal CSV reader/writer (RFC 4180 quoting).
export function parseCsv(text) {
  const rows = [];
  let row = [], f = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(f); f = ""; }
    else if (c === "\n") { row.push(f.replace(/\r$/, "")); rows.push(row); row = []; f = ""; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((k, i) => [k, r[i] ?? ""])));
}

export function toCsv(rows, cols = Object.keys(rows[0])) {
  const cell = (v) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\n") + "\n";
}
