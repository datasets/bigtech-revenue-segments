// Build the CSVs in data/ from archive/ (written by scripts/fetch.mjs).
//   node scripts/build.mjs        (no dependencies; Node 18+)
//
// archive/filings.csv lists the 10-K and 10-Q reports used; archive/facts/<accession>.csv holds each
// one's revenue facts (total, by segment, by product or service) with the company's labels.
//
// Writes:
//   data/revenue-quarterly.csv      one row per company, fiscal quarter and series (value by the filing-vintage rules below)
//   data/revenue-annual.csv         one row per company, fiscal year and series, from the 10-Ks
//   data/revenue-all-reported.csv   audit: the selected facts from every filing used
//
// Quarters 1-3 are reported directly in the 10-Qs. Fourth quarters are derived: the full year in a
// 10-K minus the first nine months in the 10-Q for the third quarter of the same fiscal year, both
// taken from filings of the same fiscal year, so that the two are on the same basis.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { COMPANIES, CONCEPTS, parseCsv, toCsv } from "./lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ARCHIVE = join(ROOT, "archive");
const OUT = join(ROOT, "data");
const FIRST_YEAR = 2016;

// Renamed members carrying the same series (values identical in overlapping periods)
const ALIASES = {
  "goog:GoogleNetworkMembersPropertiesMember": "goog:GoogleNetworkMember",
  "nvda:DatacenterMember": "nvda:DataCenterMember", "nvda:OEMandIPMember": "nvda:OEMAndOtherMember",
  "nvda:ComputeAndNetworkingMember": "nvda:ComputeAndNetworkingSegmentMember", "nvda:GraphicsMember": "nvda:GraphicsSegmentMember",
  "msft:GamingMember": "msft:XBOXMember", "msft:CommercialCloudMember": "msft:MicrosoftCloudMember",
  "msft:DynamicsMember": "msft:DynamicsProductsAndCloudServicesMember",
  "goog:OtherRevenuesMember": "goog:SubscriptionsPlatformsAndDevicesRevenueMember",
  "fb:PaymentsandOtherFeesMember": "us-gaap:ServiceOtherMember",
  // members used only in the 10-Qs for a line the 10-Ks tag on another member (same label)
  "goog:GoogleCloudSegmentMember": "goog:GoogleCloudMember", "goog:GoogleServicesSegmentMember": "goog:GoogleServicesMember",
  "amzn:AdvertisingServicesMember": "us-gaap:AdvertisingMember", "nvda:OEMIPMember": "nvda:OEMAndOtherMember",
};
// A member reused for a different measure: Microsoft's Q3 FY2026 10-Q and FY2026 10-K tag the search and
// news advertising figures (identical to earlier reports') on SearchAdvertisingMember. Keyed by accession.
const FILING_ALIASES = { "0001193125-26-191507|msft:SearchAdvertisingMember": "msft:SearchAndNewsAdvertisingMember",
  "0001193125-26-323660|msft:SearchAdvertisingMember": "msft:SearchAndNewsAdvertisingMember" };
// Series names where the latest label would be ambiguous
const SERIES_NAMES = { "Microsoft|msft:SearchAndNewsAdvertisingMember": "Search and news advertising", "Alphabet|goog:AdvertisingRevenueMember": "Advertising revenues" };
// Lines that are sums of other product lines, or cut across them; do not add them to the lines within
const AGGREGATES = new Set(["us-gaap:ProductMember", "us-gaap:ServiceMember", "us-gaap:ServiceOtherMember@Microsoft",
  "goog:GoogleAdvertisingRevenueMember", "goog:GooglePropertiesMember", "goog:AdvertisingRevenueMember",
  "msft:MicrosoftCloudMember", "nvda:ComputeMember", "nvda:NetworkingMember"]);
// A small set of series safe to quote on their own (see README)
const HEADLINE = new Set(["Apple|product|aapl:IPhoneMember", "Apple|product|us-gaap:ServiceMember",
  "Amazon|segment|amzn:AmazonWebServicesSegmentMember", "Amazon|product|us-gaap:AdvertisingMember",
  "Alphabet|product|goog:GoogleSearchOtherMember", "Alphabet|product|goog:YouTubeAdvertisingRevenueMember",
  "Alphabet|segment|goog:GoogleCloudMember", "Microsoft|segment|msft:IntelligentCloudMember", "Microsoft|product|msft:AzureMember",
  "Meta|segment|meta:FamilyOfAppsMember", "Meta|segment|meta:RealityLabsMember",
  "Nvidia|product|nvda:DataCenterMember", "Nvidia|product|nvda:GamingMember"]);
// Nvidia's FY2016-2018 10-Ks tag revenue by geography on the segment axis; not business segments
const GEO_ON_SEGMENT_AXIS = /^(country:|us-gaap:EuropeMember|nvda:Other(Americas|AsiaPacific)Member)/;

const alias = (m) => { m = ALIASES[m] ?? m; return m.startsWith("fb:") ? "meta:" + m.slice(3) : m; };
const humanise = (m) => m.split(":").pop().replace(/(Segment)?Member$/, "").replace(/(?<=[a-z])(?=[A-Z])/g, " ");
const cleanLabel = (label, m) => (label ? label.replace(/\s*\[Member\]$/, "").trim() : humanise(m));

// Fiscal year and quarter of a period ending on `end` (the fiscal year is named after the calendar
// year in which it ends). A week's margin handles 52/53-week years ending on e.g. 1 April.
function fiscal(end, fyEndMonth) {
  const d = new Date(Date.parse(end) - 7 * 864e5);
  const y = d.getUTCFullYear(), m = d.getUTCMonth() + 1;
  return { fy: y + (m > fyEndMonth ? 1 : 0), q: Math.floor(((m - fyEndMonth - 1 + 24) % 12) / 3) + 1 };
}

// ---- read the archive
const filings = parseCsv(readFileSync(join(ARCHIVE, "filings.csv"), "utf8")).filter((f) => f.extract);
filings.sort((a, b) => a.ticker.localeCompare(b.ticker) || a.filed.localeCompare(b.filed) || a.accession.localeCompare(b.accession));
const factsOf = Object.fromEntries(filings.map((f) => [f.accession, parseCsv(readFileSync(join(ARCHIVE, f.extract), "utf8"))]));
const companyLabels = {}; // fallback for a member a filing does not label: the company's label in its other filings
for (const f of filings) {
  const l = (companyLabels[f.ticker] ??= {});
  for (const x of factsOf[f.accession]) {
    if (x.segment_label) l[x.segment] = x.segment_label;
    if (x.product_label) l[x.product] = x.product_label;
  }
}

const rows = [];
const conceptConflicts = [];
for (const f of filings) {
  const [company, , fyEnd] = COMPANIES[f.ticker];
  const lab = (m) => {
    const own = factsOf[f.accession].find((x) => (x.segment === m && x.segment_label) || (x.product === m && x.product_label));
    return own ? (own.segment === m ? own.segment_label : own.product_label) : companyLabels[f.ticker][m];
  };
  // one fact per period and breakdown: prefer the first concept in CONCEPTS, and the plain fact over the ASU 2023-07 duplicate
  // Where two concepts give different values for the same breakdown they are different measures, not
  // duplicates: Alphabet's 2017-2018 filings tag the Google segment's full revenue as `Revenues` and its
  // "other revenues" (no product member) as RevenueFromContractWithCustomerExcludingAssessedTax on the
  // same segment member. Then take `Revenues`, the segment's whole revenue, and record the choice.
  const candidates = new Map();
  for (const x of factsOf[f.accession]) {
    const key = [x.period, x.start, x.end, x.segment, x.product].join("|");
    if (!candidates.has(key)) candidates.set(key, []);
    candidates.get(key).push(x);
  }
  const best = new Map();
  for (const [key, xs] of candidates) {
    const plain = xs.filter((x) => x.consolidated !== "true");
    const pool = plain.length ? plain : xs;
    const conflict = new Set(pool.map((x) => x.value)).size > 1 && pool.some((x) => x.concept === "Revenues");
    const rank = (x) => (conflict && x.concept === "Revenues" ? -1 : CONCEPTS.indexOf(x.concept)) * 2 + (x.consolidated === "true" ? 1 : 0);
    const x = [...xs].sort((a, b) => rank(a) - rank(b))[0];
    if (conflict) conceptConflicts.push(`${f.accession} ${key}: ${pool.map((y) => `${y.concept}=${y.value}`).join(", ")}; took Revenues`);
    best.set(key, x);
  }
  for (const x of best.values()) {
    const { fy, q } = fiscal(x.end, fyEnd);
    const fiscalYear = x.period === "year" ? +x.end.slice(0, 4) : fy;
    if (fiscalYear < FIRST_YEAR || GEO_ON_SEGMENT_AXIS.test(x.segment)) continue;
    const member = x.product || x.segment;
    const joined = member ? alias(FILING_ALIASES[`${f.accession}|${member}`] ?? member) : "total";
    rows.push({
      company, period: x.period, fiscal_year: fiscalYear, fiscal_quarter: x.period === "quarter" ? `Q${q}` : x.period === "nine_months" ? "Q1-Q3" : "FY",
      period_start: x.start, period_end: x.end, kind: !member ? "total" : x.product ? "product" : "segment",
      label_as_reported: member ? cleanLabel(lab(member), member) : "Total revenue",
      parent_segment: x.segment && x.product ? cleanLabel(lab(x.segment), x.segment) : "",
      member: joined, member_as_reported: member || "total", value: Math.round(+x.value / 1e6), unit: "USD millions", concept: x.concept,
      form: f.form, filed: f.filed, accession: f.accession, filing_url: f.filing_url, filing_fy: fiscal(f.report_date, fyEnd).fy,
      segment_member: x.segment,
    });
  }
}
rows.sort((a, b) => a.company.localeCompare(b.company) || a.kind.localeCompare(b.kind) || a.member.localeCompare(b.member) || a.period_end.localeCompare(b.period_end) || a.filed.localeCompare(b.filed) || a.segment_member.localeCompare(b.segment_member));

// series name: the label in the company's latest filing that uses the (joined) member
const series = {};
for (const r of [...rows].sort((a, b) => a.filed.localeCompare(b.filed))) series[`${r.company}|${r.kind}|${r.member}`] = SERIES_NAMES[`${r.company}|${r.member}`] ?? r.label_as_reported;
for (const r of rows) {
  r.series = series[`${r.company}|${r.kind}|${r.member}`];
  r.is_aggregate = AGGREGATES.has(r.member) || AGGREGATES.has(`${r.member}@${r.company}`);
  r.headline = HEADLINE.has(`${r.company}|${r.kind}|${r.member}`);
}

// A product line reported both company-wide and within a segment: use the company-wide figure, else
// the only segment's. (Where a filing gives a product line under two segments, the series is skipped.)
function pick(rs) {
  const plain = rs.filter((r) => !r.segment_member);
  if (plain.length) return plain[0];
  return new Set(rs.map((r) => r.segment_member)).size === 1 ? rs[0] : null;
}

const groupBy = (list, keyf) => { const m = new Map(); for (const x of list) { const k = keyf(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return m; };
const skey = (r) => `${r.company}|${r.kind}|${r.member}`;

// reports[series][period key] = [{value, filed, accession, ...}] in filing order, one per filing
function reports(period, forms) {
  const out = new Map();
  for (const [k, rs] of groupBy(rows.filter((r) => r.period === period && forms.includes(r.form)), (r) => `${skey(r)}|${r.period_end}|${r.accession}`)) {
    const r = pick(rs);
    if (!r) { console.warn("skipped (product under several segments):", k); continue; }
    const s = skey(r), p = r.fiscal_year + "|" + r.fiscal_quarter;
    if (!out.has(s)) out.set(s, new Map());
    if (!out.get(s).has(p)) out.get(s).set(p, []);
    out.get(s).get(p).push(r);
  }
  for (const m of out.values()) for (const l of m.values()) l.sort((a, b) => a.filed.localeCompare(b.filed));
  return out;
}

// ---- annual (10-K): value as most recently reported, first-reported kept
const annualReports = reports("year", ["10-K"]);
const annual = [];
for (const [, byYear] of annualReports) {
  for (const [, rs] of byYear) {
    const first = rs[0], latest = rs.at(-1);
    annual.push({ company: latest.company, fiscal_year: latest.fiscal_year, fiscal_year_end: latest.period_end, kind: latest.kind, series: latest.series,
      label_as_reported: latest.label_as_reported, parent_segment: latest.parent_segment, member: latest.member, value: latest.value, unit: latest.unit,
      accession: latest.accession, filing_url: latest.filing_url, filed: latest.filed, first_reported_value: first.value, first_reported_accession: first.accession,
      restated: first.value !== latest.value, is_aggregate: latest.is_aggregate, headline: latest.headline, _rs: rs });
  }
}

// ---- quarterly
// Each 10-Q reports its quarter and nine months-to-date (Q3) for this year and the year before; each 10-K
// the full year. A "vintage" is the set of filings for one fiscal year: the year's own 10-Qs and 10-K
// (first reports) or the next year's (re-cast comparatives). For each fiscal year all four quarters are
// taken from one vintage, the latest complete and consistent one, so that they are on the same basis:
//   Q1-Q3: as reported; Q4: the 10-K's full year minus the Q3 10-Q's nine months.
// A vintage is used for Q4 only if Q1+Q2+Q3 equals its nine months (within 2, rounding), both figures are
// tagged the same way (company-wide or within a segment), and either both or neither of the full year and
// the nine months changed from their first report (Amazon's 2021 10-K re-cast "Other" for 2020 while its
// 2021 10-Qs did not). While the year after has no 10-K yet, Q1-Q3 come from its 10-Qs (the figures the
// company now compares against) and Q4 from the earlier vintage.
const quarterReports = reports("quarter", ["10-Q"]);
const directQ4 = reports("quarter", ["10-K"]); // a few 10-Ks tag the fourth quarter's total: used as a check
const nineReports = reports("nine_months", ["10-Q"]);
const rejected = [];
const quarterly = [];
const tenKs = new Set(rows.filter((r) => r.form === "10-K").map((r) => `${r.company}|${r.filing_fy}`)); // fiscal years whose 10-K is out
const near = (a, b) => Math.abs(a - b) <= 2;
// The 10-K's full year and the Q3 10-Q's nine months are on different bases when a filing made after the
// 10-K reports the same nine months at a different value: the nine-month figure was later recast while the
// annual figure used was not (Alphabet's FY2019 10-K moved hedging out of Google revenue; its original 2019
// 10-Qs included it, and the 2020 10-Qs recast the 2019 nine months, but no later 10-K re-reports the old
// Google segment's year). Subtracting the two would mix measures, so the pair is rejected.
const laterNineDiffers = (s, k, n) => (nineReports.get(s)?.get(`${n.fiscal_year}|Q1-Q3`) ?? []).filter((r) => r.filed > k.filed && !near(r.value, n.value));
const laterYearDiffers = (s, k) => (annualReports.get(s)?.get(`${k.fiscal_year}|FY`) ?? []).some((r) => r.filed > k.filed && r.value !== k.value);
const basisMismatch = (s, k, n) => laterNineDiffers(s, k, n).length > 0 && !laterYearDiffers(s, k);
const seriesKeys = new Set([...quarterReports.keys(), ...nineReports.keys()]);
for (const s of seriesKeys) {
  const years = new Set([...(quarterReports.get(s)?.keys() ?? []), ...(nineReports.get(s)?.keys() ?? [])].map((p) => p.split("|")[0]));
  for (const fy of years) {
    const qr = (q) => quarterReports.get(s)?.get(`${fy}|Q${q}`) ?? [];
    const nines = nineReports.get(s)?.get(`${fy}|Q1-Q3`) ?? [];
    const fulls = annualReports.get(s)?.get(`${fy}|FY`) ?? [];
    const vintages = [...new Set([1, 2, 3].flatMap((q) => qr(q)).concat(nines, fulls).map((r) => r.filing_fy))].sort();
    const at = (list, v) => list.find((r) => r.filing_fy === v);
    // fourth quarter for each vintage that passes the checks
    const q4s = [];
    for (const v of vintages) {
      const n = at(nines, v), k = at(fulls, v);
      if (!n || !k) continue;
      const qs = [1, 2, 3].map((q) => at(qr(q), v));
      const reason = qs.some((q) => !q) ? "quarters missing"
        : !near(qs.reduce((t, q) => t + q.value, 0), n.value) ? "quarters do not sum to nine months"
        : !k.segment_member !== !n.segment_member ? "tagged differently"
        : (k.value !== fulls[0].value) !== (n.value !== nines[0].value) ? "only one re-cast"
        : k.value - n.value < 0 ? "negative"
        : basisMismatch(s, k, n) ? "full year and nine months on different bases" : "";
      if (reason) { rejected.push(`${s}|${fy} vintage ${v}: ${k.accession} ${k.value} - ${n.accession} ${n.value} (${reason})`); continue; }
      q4s.push({ ...k, fiscal_quarter: "Q4", period_start: new Date(Date.parse(n.period_end) + 864e5).toISOString().slice(0, 10), value: k.value - n.value, derived: true, minus_accession: n.accession, year_value: k.value });
    }
    const q4v = q4s.at(-1)?.filing_fy;
    for (const q of [1, 2, 3]) {
      const rs = qr(q);
      if (!rs.length) continue;
      const newest = rs.at(-1);
      // the newer vintage if its 10-K is not out yet (the latest year only), else the Q4 vintage, else the newest report
      const pickv = q4v !== undefined && newest.filing_fy > q4v && !tenKs.has(`${newest.company}|${newest.filing_fy}`) ? newest.filing_fy : q4v !== undefined && at(rs, q4v) ? q4v : newest.filing_fy;
      quarterly.push(qrow(rs.filter((r) => r.filing_fy <= pickv)));
    }
    if (q4s.length) quarterly.push(qrow(q4s));
  }
}
function qrow(rs) {
  const first = rs[0], latest = rs.at(-1);
  return { company: latest.company, fiscal_year: latest.fiscal_year, fiscal_quarter: latest.fiscal_quarter, period_start: latest.period_start, period_end: latest.period_end,
    kind: latest.kind, series: latest.series, label_as_reported: latest.label_as_reported, parent_segment: latest.parent_segment, member: latest.member,
    value: latest.value, unit: latest.unit, derived: !!latest.derived, accession: latest.accession, filing_url: latest.filing_url, filed: latest.filed,
    minus_accession: latest.minus_accession ?? "", first_reported_value: first.value, first_reported_accession: first.accession, restated: first.value !== latest.value,
    is_aggregate: latest.is_aggregate, headline: latest.headline, year_value: latest.year_value, _vintage: latest.filing_fy, _rs: rs };
}
// check: fourth quarters a 10-K tags directly
let directOk = 0, directOff = 0;
for (const q of quarterly.filter((q) => q.derived)) {
  const d = directQ4.get(`${q.company}|${q.kind}|${q.member}`)?.get(`${q.fiscal_year}|Q4`)?.find((r) => r.accession === q.accession);
  if (d) near(d.value, q.value) ? directOk++ : (directOff++, console.warn(`direct Q4 differs: ${q.company} ${q.series} FY${q.fiscal_year}: ${d.value} vs ${q.value}`));
}

// Basis breaks: this period's value comes from filing B, the previous period's from an earlier filing A.
// If a filing no later than A reported this period with a different value, B restated this period but
// not the previous one, so the two are on different bases.
function markBreaks(list, order) {
  for (const [k, ss] of groupBy(list, (a) => `${a.company}|${a.kind}|${a.member}`)) {
    ss.sort(order);
    ss.forEach((a, i) => {
      const prev = i > 0 ? ss[i - 1] : null;
      const adjacent = prev && (a.fiscal_quarter ? qnum(a) - qnum(prev) === 1 : a.fiscal_year - prev.fiscal_year === 1);
      const older = adjacent ? a._rs.filter((r) => r.filed <= prev.filed).at(-1) : null;
      // Quarterly: rows of one fiscal year taken from one vintage (filings of one fiscal year) are on one basis, even
      // if each was recast from its original report (e.g. Alphabet's 2017 quarters, all with the Nest reclassification).
      const sameVintage = !!(a.fiscal_quarter && prev && a.fiscal_year === prev.fiscal_year && a._vintage === prev._vintage);
      // Quarterly, across vintages: also a break where a filing of a later vintage, up to this row's, re-reported the
      // previous period (for a derived Q4, its full year) at a different value, so the previous row keeps the old
      // basis (e.g. Alphabet 2018 Q4, with hedging, against the recast 2019 Q1, without).
      const prevRecast = !!(adjacent && a.fiscal_quarter && prev._vintage < a._vintage && (prev.derived
        ? (annualReports.get(k)?.get(`${prev.fiscal_year}|FY`) ?? []).some((r) => r.filing_fy > prev._vintage && r.filing_fy <= a._vintage && r.value !== prev.year_value)
        : (quarterReports.get(k)?.get(`${prev.fiscal_year}|${prev.fiscal_quarter}`) ?? []).some((r) => r.filing_fy > prev._vintage && r.filing_fy <= a._vintage && !near(r.value, prev.value))));
      a.break_before = !!(adjacent && !sameVintage && prev.accession !== a.accession && ((older && older.value !== a.value) || prevRecast));
    });
  }
}
const qnum = (a) => a.fiscal_year * 4 + +a.fiscal_quarter.slice(1);

// Nvidia Data Center is an aggregate wherever its constituent market platforms (Hyperscale; AI Clouds,
// Industrial, & Enterprise) are reported for the same period, including recast FY2026 comparatives.
const DC_PARTS = ["nvda:HyperscaleMember", "nvda:AICloudsIndustrialEnterpriseMember"];
for (const list of [quarterly, annual]) {
  const have = new Set(list.filter((a) => DC_PARTS.includes(a.member)).map((a) => `${a.member}|${a.period_end ?? a.fiscal_year_end}`));
  for (const a of list) if (a.member === "nvda:DataCenterMember" && DC_PARTS.every((m) => have.has(`${m}|${a.period_end ?? a.fiscal_year_end}`))) a.is_aggregate = true;
}
markBreaks(annual, (a, b) => a.fiscal_year - b.fiscal_year);
markBreaks(quarterly, (a, b) => qnum(a) - qnum(b));

// ---- checks
const kindOrder = ["total", "segment", "product"];
const sortOut = (a, b) => a.company.localeCompare(b.company) || kindOrder.indexOf(a.kind) - kindOrder.indexOf(b.kind) || a.series.localeCompare(b.series) || a.member.localeCompare(b.member) || a.fiscal_year - b.fiscal_year || (a.fiscal_quarter ?? "").localeCompare(b.fiscal_quarter ?? "");
annual.sort(sortOut);
quarterly.sort(sortOut);
// four quarters against the 10-K full year they were derived from (equal unless Q1-Q3 come from a newer
// vintage without a 10-K yet), and against the latest annual figure (differs where a later 10-K re-cast the year)
const annualIndex = new Map(annual.map((a) => [`${a.company}|${a.kind}|${a.member}|${a.fiscal_year}`, a]));
let sumOk = 0, sumOff = 0, latestOff = 0;
const offs = [];
for (const [k, qs] of groupBy(quarterly, (q) => `${q.company}|${q.kind}|${q.member}|${q.fiscal_year}`)) {
  if (qs.length !== 4) continue;
  const q4 = qs.find((q) => q.fiscal_quarter === "Q4");
  const sum = qs.reduce((t, q) => t + q.value, 0);
  if (near(sum, q4.year_value)) sumOk++; else { sumOff++; offs.push(`${k}: quarters ${sum}, 10-K year ${q4.year_value}`); }
  const a = annualIndex.get(`${qs[0].company}|${qs[0].kind}|${qs[0].member}|${qs[0].fiscal_year}`);
  if (a && !near(a.value, sum)) latestOff++;
}
// total revenue: the latest quarters of each company
for (const c of Object.values(COMPANIES).map((x) => x[0])) {
  const t = quarterly.filter((q) => q.company === c && q.kind === "total").at(-1);
  console.log(`${c}: latest quarter FY${t.fiscal_year} ${t.fiscal_quarter} (to ${t.period_end}), total revenue ${t.value}`);
}

// Sanity check: no segment or product line may exceed its company's total revenue for the same period.
// (Catches a wrong concept or member being selected, as with Alphabet's Google segment in 2017-2018.)
const overTotal = [];
for (const [list, pk] of [[quarterly, (a) => `${a.company}|${a.period_start}|${a.period_end}`], [annual, (a) => `${a.company}|${a.fiscal_year_end}`]]) {
  const totals = new Map(list.filter((a) => a.kind === "total").map((a) => [pk(a), a.value]));
  for (const a of list) {
    const t = totals.get(pk(a));
    if (a.kind !== "total" && t !== undefined && a.value > t) overTotal.push(`${a.company} ${a.kind} ${a.series} FY${a.fiscal_year} ${a.fiscal_quarter ?? "FY"}: ${a.value} > total ${t}`);
  }
}
// Sanity check: every derived Q4 subtracts a nine-month figure on the same basis as the full year: no filing made
// after the 10-K re-reports those nine months at a different value unless a later 10-K also re-reports the year.
const mixedQ4 = quarterly.filter((q) => q.derived).filter((q) => {
  const s = `${q.company}|${q.kind}|${q.member}`, k = { fiscal_year: q.fiscal_year, filed: q.filed, value: q.year_value };
  const n = (nineReports.get(s)?.get(`${q.fiscal_year}|Q1-Q3`) ?? []).find((r) => r.accession === q.minus_accession);
  return !n || basisMismatch(s, k, n);
});
if (mixedQ4.length) { console.error(`FAIL: ${mixedQ4.length} derived Q4s mix bases:\n  ` + mixedQ4.map((q) => `${q.company} ${q.series} FY${q.fiscal_year}`).join("\n  ")); process.exit(1); }
console.log(`checked: all ${quarterly.filter((q) => q.derived).length} derived Q4s subtract nine months on the full year's basis`);
if (overTotal.length) { console.error(`FAIL: ${overTotal.length} rows exceed their company's total revenue:\n  ` + overTotal.join("\n  ")); process.exit(1); }
console.log(`checked: no segment or product row exceeds its company's total revenue for the period`);
if (conceptConflicts.length) console.log(`concept conflicts resolved to Revenues: ${conceptConflicts.length}`);

// ---- write
mkdirSync(OUT, { recursive: true });
const strip = (list) => list.map(({ _rs, _vintage, ...r }) => r);
const qcols = ["company", "fiscal_year", "fiscal_quarter", "period_start", "period_end", "kind", "series", "label_as_reported", "parent_segment", "member", "value", "unit",
  "derived", "accession", "filing_url", "filed", "minus_accession", "first_reported_value", "first_reported_accession", "restated", "is_aggregate", "headline", "break_before"];
const acols = ["company", "fiscal_year", "fiscal_year_end", "kind", "series", "label_as_reported", "parent_segment", "member", "value", "unit", "accession", "filing_url", "filed",
  "first_reported_value", "first_reported_accession", "restated", "is_aggregate", "headline", "break_before"];
const rcols = ["company", "period", "fiscal_year", "fiscal_quarter", "period_start", "period_end", "kind", "series", "label_as_reported", "parent_segment", "segment_member", "member",
  "member_as_reported", "value", "unit", "concept", "form", "filed", "accession", "filing_url"];
writeFileSync(join(OUT, "revenue-quarterly.csv"), toCsv(strip(quarterly), qcols));
writeFileSync(join(OUT, "revenue-annual.csv"), toCsv(strip(annual), acols));
const audit = [...rows].sort((a, b) => a.company.localeCompare(b.company) || a.filed.localeCompare(b.filed) || a.accession.localeCompare(b.accession) || a.period.localeCompare(b.period) || a.period_end.localeCompare(b.period_end) || kindOrder.indexOf(a.kind) - kindOrder.indexOf(b.kind) || a.member_as_reported.localeCompare(b.member_as_reported) || a.segment_member.localeCompare(b.segment_member));
writeFileSync(join(OUT, "revenue-all-reported.csv"), toCsv(audit.map((r) => ({ ...r, segment_member: r.segment_member || "none" })), rcols));
console.log(`${filings.length} filings, ${rows.length} reported facts; ${annual.length} annual rows (${annual.filter((a) => a.break_before).length} basis breaks); ${quarterly.length} quarterly rows (${quarterly.filter((q) => q.derived).length} derived Q4, checked against ${directOk} tagged directly, ${directOff} differ; ${quarterly.filter((q) => q.break_before).length} basis breaks)`);
console.log(`four quarters vs the 10-K year used: ${sumOk} match, ${sumOff} differ; vs the latest annual figure: ${latestOff} differ (later re-casts)`);
console.log(`fourth-quarter pairs not used (different bases): ${rejected.length}`);
if (process.argv.includes("--verbose")) { for (const o of conceptConflicts) console.log("  concept " + o); for (const o of offs) console.log("  " + o); for (const o of rejected) console.log("  rejected " + o); }
