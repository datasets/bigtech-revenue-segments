// Download the XBRL data of the 10-K and 10-Q reports of Apple, Alphabet, Amazon, Microsoft, Meta
// and Nvidia from SEC EDGAR, and save the revenue facts the build needs into archive/.
//   node scripts/fetch.mjs        (no dependencies; Node 18+)
//
// For each company:
//   1. The filing list: https://data.sec.gov/submissions/CIK##########.json (+ the older pages it links).
//   2. Every 10-K for a fiscal year ending in 2017 or later, and every 10-Q for a quarter ending in
//      April 2016 or later (amendments are not used). Each 10-K also reports the two or three years
//      before it and each 10-Q the same period a year earlier, which takes the series back to 2016.
//   3. For each filing: the filing index (index.json), the XBRL instance (inline XBRL: <doc>_htm.xml)
//      and the label linkbase (<doc>_lab.xml), which gives the company's own name for each member.
//
// From each instance this keeps every revenue fact (scripts/lib.mjs CONCEPTS) for a quarter
// (80-100 days), nine months (260-285 days) or a year (330-380 days) that is either the total
// (no dimensions) or broken down by business segment (StatementBusinessSegmentsAxis), product
// or service (ProductOrServiceAxis), both, or Microsoft's Microsoft Cloud axis. Segment facts that
// under ASU 2023-07 also carry ConsolidationItemsAxis = OperatingSegmentsMember are kept, flagged.
// They are written to archive/facts/<accession>.csv with the member labels; archive/filings.csv
// records each document's URL, byte size and sha256. scripts/build.mjs rebuilds the CSVs from
// archive/ alone. Raw downloads are cached in cache/ (git-ignored; reused on later runs), and filings
// already listed in archive/filings.csv are skipped, so a scheduled run downloads only new filings.
//
// User-Agent: SEC refuses requests without a contact email and returns 403 to the DataHub house
// User-Agent, so EDGAR requests send "DataHub Research hello@datahub.io" (approved for SEC by
// Rufus Pollock, 20 Nov 2026). SEC asks for at most 10 requests a second; this waits 250 ms
// between requests (at most 4 a second).

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { COMPANIES, CONCEPTS, SEGMENT, PRODUCT, MSFT_CLOUD, accNoDash, filingBase, attrs, unescape, parseCsv, toCsv } from "./lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = join(ROOT, "cache");
const ARCHIVE = join(ROOT, "archive");
const FACTS = join(ARCHIVE, "facts");
const UA = "DataHub Research hello@datahub.io";
const TENK_FROM = "2017-01-01"; // period end of the first 10-K used
const TENQ_FROM = "2016-04-01"; // period end of the first 10-Q used

for (const d of [CACHE, ARCHIVE, FACTS]) mkdirSync(d, { recursive: true });

let last = 0;
async function get(url, cacheName) {
  const path = cacheName && join(CACHE, cacheName);
  if (path && existsSync(path)) return readFileSync(path);
  const wait = last + 250 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  for (let attempt = 1; ; attempt++) {
    last = Date.now();
    const res = await fetch(url, { headers: { "User-Agent": UA, "Accept-Encoding": "gzip, deflate" } });
    if (res.ok) {
      const buf = Buffer.from(await res.arrayBuffer());
      if (path) writeFileSync(path, buf);
      return buf;
    }
    if (attempt >= 3 || res.status === 404) throw new Error(`${url}: HTTP ${res.status}`);
    await new Promise((r) => setTimeout(r, 2000 * attempt));
  }
}
const sha = (buf) => createHash("sha256").update(buf).digest("hex");

// Member QName -> label (terse label if there is one, else the standard label), from a label linkbase.
function labels(xml) {
  const out = {};
  for (const [, body] of xml.matchAll(/<(?:link:)?labelLink\b[^>]*>([\s\S]*?)<\/(?:link:)?labelLink>/g)) {
    const locs = {}, labs = {};
    for (const [, a] of body.matchAll(/<(?:link:)?loc\b([^>]*?)\/?>/g)) {
      const t = attrs(a);
      locs[t["xlink:label"]] = (t["xlink:href"] || "").split("#").pop();
    }
    for (const [, a, text] of body.matchAll(/<(?:link:)?label\b([^>]*?)>([\s\S]*?)<\/(?:link:)?label>/g)) {
      const t = attrs(a), role = t["xlink:role"] || "", key = t["xlink:label"];
      if (role.endsWith("/terseLabel") || (role.endsWith("/label") && !(key in labs))) labs[key] = unescape(text.replace(/<[^>]+>/g, "")).trim();
    }
    for (const [, a] of body.matchAll(/<(?:link:)?labelArc\b([^>]*?)\/?>/g)) {
      const t = attrs(a), from = t["xlink:from"], to = t["xlink:to"];
      if (from in locs && to in labs) out[locs[from].replace("_", ":")] = labs[to];
    }
  }
  return out;
}

const days = (s, e) => (Date.parse(e) - Date.parse(s)) / 864e5;
function periodClass(s, e) {
  const d = days(s, e);
  return d >= 80 && d <= 100 ? "quarter" : d >= 260 && d <= 285 ? "nine_months" : d >= 330 && d <= 380 ? "year" : "";
}

// Revenue facts in an XBRL instance, on the allowed axes.
function facts(xml) {
  const ctx = {};
  for (const [, , a, body] of xml.matchAll(/<([\w-]+:)?context\b([^>]*)>([\s\S]*?)<\/\1context>/g)) {
    if (/typedMember/.test(body)) continue;
    const s = body.match(/<(?:[\w-]+:)?startDate>\s*([\d-]+)/), e = body.match(/<(?:[\w-]+:)?endDate>\s*([\d-]+)/);
    if (!s || !e) continue;
    const period = periodClass(s[1], e[1]);
    if (!period) continue;
    const dims = {};
    for (const [, da, m] of body.matchAll(/<(?:[\w-]+:)?explicitMember\b([^>]*)>([^<]*)</g)) dims[attrs(da).dimension] = m.trim();
    const consolidated = dims["srt:ConsolidationItemsAxis"];
    delete dims["srt:ConsolidationItemsAxis"];
    if (consolidated !== undefined && consolidated !== "us-gaap:OperatingSegmentsMember") continue;
    const keys = Object.keys(dims);
    if (!(keys.every((k) => k === SEGMENT || k === PRODUCT) || (keys.length === 1 && keys[0] === MSFT_CLOUD))) continue;
    ctx[attrs(a).id] = { start: s[1], end: e[1], period, dims, consolidated: consolidated !== undefined };
  }
  const out = [];
  const re = new RegExp(`<us-gaap:(${CONCEPTS.join("|")})\\b([^>]*?)(?:/>|>([^<]*)</us-gaap:\\1>)`, "g");
  for (const [, concept, a, text] of xml.matchAll(re)) {
    const t = attrs(a), c = ctx[t.contextRef];
    if (!c || !t.unitRef || !(text || "").trim()) continue;
    out.push({ concept, ...c, value: text.trim() });
  }
  return out;
}

// Filings already in archive/ are not downloaded again (filed reports do not change; an amendment is a
// new filing). `node scripts/fetch.mjs --all` re-downloads and re-extracts everything.
const known = new Map();
if (!process.argv.includes("--all") && existsSync(join(ARCHIVE, "filings.csv")))
  for (const r of parseCsv(readFileSync(join(ARCHIVE, "filings.csv"), "utf8"))) if (!r.extract || existsSync(join(ARCHIVE, r.extract))) known.set(r.accession, r);

const manifest = [];
const retrieved = new Date().toISOString().slice(0, 10);
const keep = new Set();
const submissions = [];

for (const [ticker, [company, cik]] of Object.entries(COMPANIES)) {
  const subsUrl = `https://data.sec.gov/submissions/CIK${cik.padStart(10, "0")}.json`;
  submissions.push(subsUrl);
  const subs = JSON.parse(await get(subsUrl));
  const pages = [subs.filings.recent];
  for (const f of subs.filings.files) if (f.filingTo >= TENQ_FROM) pages.push(JSON.parse(await get(`https://data.sec.gov/submissions/${f.name}`)));
  const filings = [];
  for (const r of pages) r.form.forEach((_, i) => filings.push(Object.fromEntries(Object.keys(r).map((k) => [k, r[k][i]]))));
  const wanted = filings.filter((f) => (f.form === "10-K" && f.reportDate >= TENK_FROM) || (f.form === "10-Q" && f.reportDate >= TENQ_FROM));
  for (const f of wanted.sort((a, b) => a.filingDate.localeCompare(b.filingDate))) {
    const acc = f.accessionNumber, base = filingBase(cik, acc);
    if (known.has(acc)) { const k = known.get(acc); manifest.push(k); if (k.extract) keep.add(`${acc}.csv`); continue; }
    const idx = JSON.parse(await get(`${base}/index.json`, `${acc}.index.json`));
    const names = idx.directory.item.map((i) => i.name);
    const instance = names.find((n) => /_htm\.xml$/i.test(n)) ?? names.find((n) => /\.xml$/i.test(n) && !/_(cal|def|lab|pre)\.xml$|^FilingSummary|^MetaLinks/i.test(n));
    const lab = names.find((n) => /_lab\.xml$/i.test(n)) ?? names.find((n) => /\.xsd$/i.test(n));
    const row = { ticker, company, accession: acc, form: f.form, filed: f.filingDate, report_date: f.reportDate, primary_document: f.primaryDocument, filing_url: `${base}/${f.primaryDocument}`,
      instance: "", instance_bytes: "", instance_sha256: "", labels: "", labels_sha256: "", facts: 0, extract: "" };
    if (!instance) { manifest.push({ ...row, note: "no XBRL instance" }); console.warn(acc, "no XBRL instance"); continue; }
    const ibuf = await get(`${base}/${instance}`, `${acc}.xml`);
    const lbuf = lab ? await get(`${base}/${lab}`, `${acc}.lab.xml`) : null;
    const lmap = lbuf ? labels(lbuf.toString("utf8")) : {};
    const fs = facts(ibuf.toString("utf8"));
    const rows = fs.map((x) => ({ concept: x.concept, period: x.period, start: x.start, end: x.end, segment: x.dims[SEGMENT] || "", product: x.dims[PRODUCT] || x.dims[MSFT_CLOUD] || "",
      axis: x.dims[MSFT_CLOUD] ? MSFT_CLOUD : x.dims[PRODUCT] ? PRODUCT : "", consolidated: x.consolidated, value: x.value,
      segment_label: lmap[x.dims[SEGMENT]] || "", product_label: lmap[x.dims[PRODUCT] || x.dims[MSFT_CLOUD]] || "" }));
    rows.sort((a, b) => a.end.localeCompare(b.end) || a.period.localeCompare(b.period) || a.segment.localeCompare(b.segment) || a.product.localeCompare(b.product) || a.concept.localeCompare(b.concept));
    const name = `facts/${acc}.csv`;
    if (rows.length) { writeFileSync(join(ARCHIVE, name), toCsv(rows, ["concept", "period", "start", "end", "segment", "product", "axis", "consolidated", "value", "segment_label", "product_label"])); keep.add(`${acc}.csv`); }
    manifest.push({ ...row, instance: `${base}/${instance}`, instance_bytes: ibuf.length, instance_sha256: sha(ibuf), labels: lab ? `${base}/${lab}` : "", labels_sha256: lbuf ? sha(lbuf) : "",
      facts: rows.length, extract: rows.length ? name : "", note: rows.length ? "" : "no revenue facts found" });
    console.log(company, f.form, f.filingDate, f.reportDate, acc, rows.length);
  }
}

// The SEC's website policy (licence statement). Optional: a failure keeps the archived copy.
const POLICY = "https://www.sec.gov/about/privacy-information";
try {
  const buf = await get(POLICY);
  if (!buf.toString("utf8").includes("is considered public information")) throw new Error("statement not found");
  mkdirSync(join(ARCHIVE, "pages"), { recursive: true });
  writeFileSync(join(ARCHIVE, "pages", "sec-privacy-information.html"), buf);
  console.log(`pages/sec-privacy-information.html  ${buf.length} bytes  sha256 ${sha(buf)}`);
} catch (e) {
  console.warn(`SEC website policy page not refreshed (${e.message}); keeping the archived copy`);
}

for (const n of readdirSync(FACTS)) if (!keep.has(n)) rmSync(join(FACTS, n));
manifest.sort((a, b) => a.company.localeCompare(b.company) || a.filed.localeCompare(b.filed) || a.accession.localeCompare(b.accession));
writeFileSync(join(ARCHIVE, "filings.csv"), toCsv(manifest, ["ticker", "company", "accession", "form", "filed", "report_date", "primary_document", "filing_url", "instance", "instance_bytes", "instance_sha256", "labels", "labels_sha256", "facts", "extract", "note"]));
writeFileSync(join(ARCHIVE, "sources.json"), JSON.stringify({ retrieved, user_agent: UA, submissions, filings: manifest.length, extracts: keep.size }, null, 2) + "\n");
console.log(`${manifest.length} filings, ${keep.size} fact extracts`);
