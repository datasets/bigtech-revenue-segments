Quarterly and annual revenue of six big tech companies (Apple, Alphabet, Amazon, Microsoft, Meta and Nvidia), in total and broken down by business segment and by product or service line, exactly as each company tags it in the XBRL data of its 10-Q and 10-K reports to the US Securities and Exchange Commission (SEC). It covers fiscal 2016 to the latest quarter filed: the quarter to 30 September 2026 for Alphabet, Amazon, Meta and Microsoft, Apple's fiscal year to 26 September 2026, and Nvidia's quarter to 26 July 2026. Each segment and product line is named as the company names it. Every row gives the value as most recently reported, keeps the first-reported value, and cites the filing's accession number with a link to the document on EDGAR.

## What stands out

Nvidia's Data Center revenue was $89,023 million in the quarter to 26 July 2026 (Nvidia's fiscal Q2 2027), 8.6 times the $10,323 million of the same quarter three years earlier (to 30 July 2023). That is the fastest three-year growth of any segment or product line in the data that the companies still report and that had at least $1 billion of quarterly revenue at the start. Nvidia's Compute & Networking segment, which contains Data Center, grew almost as fast (8.5 times). The next fastest is Alphabet's Google Cloud segment, up 3.7 times from $8,411 million in July to September 2023 to $30,709 million in July to September 2026.

## Data

- [`data/revenue-quarterly.csv`](data/revenue-quarterly.csv): one row per company, fiscal quarter and series (2,473 rows, 90 series), in USD millions.
  - `kind` is `total`, `segment` or `product`. `series` is the company's own name for the line, taken from the latest filing that uses it. Filter on `kind` as well as `series`, because some names appear as both a segment and a product line (AWS; Google Cloud in 2018 to 2020).
  - Quarters 1 to 3 are as reported in the 10-Qs. No filing reports fourth quarters by segment, so they are derived (`derived` = true): the full year in the 10-K minus the nine months to the end of the third quarter in the 10-Q of the same fiscal year (`minus_accession`). For each fiscal year all four quarters come from one set of filings (see How it is built), so they sum to the 10-K's figure for the year.
  - `value` is the latest reported figure; `first_reported_value` and `first_reported_accession` give the first one, and `restated` flags a change. `break_before` = true marks a basis break: this quarter and the one before come from filings on different bases, so the change between them is partly a reporting change.
  - `is_aggregate` = true marks lines that sum or cut across other product lines (Products, Services, Google advertising, Microsoft Cloud, Nvidia Compute and Networking, and Nvidia Data Center from fiscal 2027). Don't add them to the lines within them. `headline` = true marks 13 series safe to quote on their own (the table below).
- [`data/revenue-annual.csv`](data/revenue-annual.csv): one row per company, fiscal year and series from the 10-Ks (691 rows), with the same columns where they apply. Each value is the figure in the most recent 10-K that reports the year.
- [`data/revenue-all-reported.csv`](data/revenue-all-reported.csv): audit file with every quarterly, nine-month and annual revenue fact from every filing used (6,197 facts from 247 filings), with the XBRL concept and member, so any value can be found in the filing's XBRL data.

Headline series in the latest quarter each company has reported (USD millions):

| Company | Series | Kind | Latest quarter | Revenue | Same quarter a year earlier |
|---|---|---|---|---|---|
| Apple | iPhone | product | FY2026 Q4 (to 26 Sep 2026) | 57,583 | 49,025 |
| Apple | Services | product | FY2026 Q4 | 31,573 | 28,750 |
| Amazon | AWS | segment | Q3 2026 | 45,984 | 33,006 |
| Amazon | Advertising services | product | Q3 2026 | 19,637 | 17,703 |
| Alphabet | Google Search & other | product | Q3 2026 | 63,350 | 56,567 |
| Alphabet | YouTube ads | product | Q3 2026 | 11,207 | 10,261 |
| Alphabet | Google Cloud | segment | Q3 2026 | 30,709 | 15,157 |
| Microsoft | Azure | product | FY2027 Q1 (to 30 Sep 2026) | 33,165 | 22,384 |
| Meta | Family of Apps | segment | Q3 2026 | 64,158 | 50,772 |
| Meta | Reality Labs | segment | Q3 2026 | 443 | 470 |
| Nvidia | Data Center | product | FY2027 Q2 (to 26 Jul 2026) | 89,023 | 41,096 |

Two headline series of the earlier annual version end with the companies' new reporting (see below): Microsoft Intelligent Cloud (last quarter FY2026 Q4, 39,306) and Nvidia Gaming (last quarter FY2026 Q4, 3,727).

## Series notes

- **Fiscal years differ.** `fiscal_year` is named after the calendar year in which the fiscal year ends, which is how each company numbers it. Apple's year ends in late September, Microsoft's on 30 June and Nvidia's in late January (Nvidia's fiscal 2027 runs from late January 2026 to January 2027). Alphabet, Amazon and Meta use the calendar year. Use `period_start` and `period_end` to line up quarters across companies; don't line up fiscal quarters as if they were the same period.
- **Not comparable across companies.** Each company defines its own segments and product lines. For "how big is each cloud business?" the closest like-for-like figures are AWS (segment), Google Cloud (segment, which includes Google Workspace) and Microsoft Azure (product line, reported from fiscal 2026). Microsoft's "Microsoft Cloud" figure cuts across its segments and is not comparable with AWS.
- **New segments in the latest filings.** Two companies changed their reporting in the quarter just filed:
  - Microsoft's 10-Q for the quarter to 30 September 2026 replaces its three segments (Productivity and Business Processes, Intelligent Cloud, More Personal Computing) with two, "Agents and Infra" and "Devices and Consumer", and reports new product lines, among them "Azure" (the first Azure dollar figure in any of the filings used). It re-casts only the same quarter a year earlier, so the new series start in FY2026 Q1 and the old ones end in FY2026 Q4. Microsoft Cloud continues unchanged (63,900 in FY2027 Q1, 49,100 a year earlier).
  - Nvidia's 10-Qs for fiscal 2027 split Data Center into "Hyperscale" and "AI Clouds, Industrial, & Enterprise", and report "Edge Computing" in place of Gaming, Professional Visualization, Automotive and OEM and Other. Data Center is still reported and equals the sum of the two new lines.
- **Earlier segmentation changes, where old and new overlap:**
  - Alphabet's "Google" segment (to 2020 in the quarterly data) gave way to "Google Services" and "Google Cloud" (from 2018).
  - Nvidia's "GPU" and "Tegra Processor" segments (to FY2020) gave way to "Graphics" and "Compute & Networking" (from FY2019).
  - Microsoft re-cast its segments more than once, moving revenue between Productivity and Business Processes, Intelligent Cloud and More Personal Computing. For example, in the annual data Intelligent Cloud appears to fall from 74,965 (FY2022) to 72,944 (FY2023): the FY2025 10-K re-cast FY2023 but not FY2022, so the change is not a real decline (`break_before`). The FY2025 10-K regrouped "Office Products and Cloud Services" into "Microsoft 365 Commercial/Consumer products and cloud services", with changed scope; they are kept as separate series. The FY2026 10-K renamed "Gaming" to "XBOX" (same figures), and the two are joined.
  - Amazon split "Advertising services" out of "Other" (re-cast from 2019 in its 2021 10-K), and Meta has reported Family of Apps and Reality Labs segments since its 2021 10-K (re-cast to 2019).

  Segment rows for one period therefore do not always sum to the total, and product rows include aggregates alongside the lines within them.
- **Renamed members are joined into one series** only where the values are identical in overlapping periods or the 10-Qs and 10-Ks use different members for the same line with the same label: Nvidia Datacenter to Data Center, OEM & IP (and the 10-Q member OEM IP) to OEM & Other, and the two segment-member renames; Alphabet "Google Network Members' Properties" to "Google Network", "Other revenues" to "Google subscriptions, platforms, and devices", and the 10-Qs' Google Services and Google Cloud segment members to the 10-Ks'; Amazon's 10-Q Advertising services member to the 10-K's; Microsoft Commercial Cloud to Microsoft Cloud, Dynamics to Dynamics products and cloud services, and Gaming to XBOX; Meta "Payments and other fees" to "Other revenue", and its `fb:` members to `meta:`. Microsoft's Q3 FY2026 10-Q and FY2026 10-K tag the "Search and news advertising" figures under the older "Search advertising" member; those are joined to Search and news advertising. `member` gives the joined member and `label_as_reported` the label in the cited filing.
- **Alphabet's segments exclude hedging gains and losses**, which Alphabet reports separately, so its segment revenues differ from the total by a small amount.
- **Basis breaks.** A filing re-casts only the periods it shows: a 10-Q the same quarter a year earlier, a 10-K two or three years. When a company re-segments, recent periods and older ones sit in one series on different bases. Those quarters have `break_before` = true (91 quarterly rows; 26 annual rows). For 24 series-years the four quarters differ from the latest annual figure because a later 10-K re-cast the year again; the quarters still sum to the 10-K figure they were derived from.
- **Gaps.** A fourth quarter is left out where no set of filings gives a consistent pair (58 pairs were set aside, for example Amazon "Other" for 2020 and 2021, Apple's product lines for FY2018, Meta "Other revenue" for 2021, and the overlapping Alphabet segments). Nvidia's 10-Qs tag market platforms (Data Center, Gaming and so on) from fiscal 2019, so quarterly product lines for Nvidia start there; the annual file has them from fiscal 2016.
- **Excluded:** Nvidia's FY2016 to FY2018 10-Ks tag revenue by country on the segment axis; those rows are left out because they are geography, not business segments. Geographic breakdowns in general (apart from Apple's segments, which are geographic by design) are out of scope.

## How it is built

`scripts/fetch.mjs` reads each company's filing list from the EDGAR submissions API and downloads the XBRL instance and label linkbase of every 10-K for a fiscal year ending in 2017 or later and every 10-Q for a quarter ending in April 2016 or later (247 filings; amendments are not used). It keeps every revenue fact (concepts `RevenueFromContractWithCustomerExcludingAssessedTax`, `Revenues`, `SalesRevenueNet`) for a quarter, nine months or a year that is either the total or broken down on `StatementBusinessSegmentsAxis` and/or `ProductOrServiceAxis`, plus Microsoft's Microsoft Cloud axis, with the company's label for each member, in `archive/facts/<accession>.csv`; `archive/filings.csv` records each document's URL, byte size and sha256. `scripts/build.mjs` rebuilds the three CSVs from `archive/` alone.

Quarterly values: each 10-Q reports its quarter for this year and the year before, and the nine months to date. For each fiscal year the build takes all four quarters from one "vintage" of filings, either the year's own 10-Qs and 10-K (first reports) or the next year's (re-cast comparatives), choosing the latest vintage in which the three quarters sum to the nine months, the full year and nine months are tagged the same way, and both or neither were re-cast. While the following year's 10-K is not yet out, quarters 1 to 3 come from the following year's 10-Qs (the figures the company now compares against). Checks on every build: in all 567 derived fourth quarters, the four quarters sum to the 10-K figure used; the 16 fourth-quarter totals that 10-Ks tag directly all equal the derived ones; and the annual file reproduces the earlier version (below).

## Earlier version

This dataset was first published as [datahub.io/datapressr/bigtech-revenue-segments](https://datahub.io/datapressr/bigtech-revenue-segments) (built in a research repository on 21 November 2026, annual figures from 10-Ks only). This is its maintained home: the same method, rebuilt in Node so that it refetches from EDGAR on a schedule, and extended with quarterly figures from the 10-Qs up to the third quarter of calendar 2026. The annual file has the same 691 rows, and every value, accession, series name and flag is the same as in the earlier version. It also reads the 10-Ks for fiscal 2017, which the earlier version did not, so for 40 rows of fiscal 2016 and 2017 the first-reported figure now cites that earlier 10-K (6 of those first-reported values differ). The earlier version's sample check of 20 rows against the filings passed.

## Source and licence

Apple Inc. (CIK 0000320193), Alphabet Inc. (CIK 0001652044), Amazon.com, Inc. (CIK 0001018724), Microsoft Corporation (CIK 0000789019), Meta Platforms, Inc. (CIK 0001326801) and NVIDIA Corporation (CIK 0001045810): 10-Q and 10-K filings on SEC EDGAR, https://www.sec.gov/edgar/search/, found through the EDGAR submissions API (for example https://data.sec.gov/submissions/CIK0001045810.json). Retrieved 29 November 2026. Nvidia had not filed its 10-Q for the quarter to October 2026 by then; it will be added by the next refresh.

Licence: public domain factual revenue figures (`other-pd`). Source: the companies' filings, via SEC EDGAR. Revenue figures are facts, which US copyright does not protect; this label does not assert that the companies' complete filings are public domain. The SEC says: "Information presented on sec.gov is considered public information and may be copied or further distributed by users of the web site without the SEC's permission. Please consider appropriate citation to the SEC as the source." (https://www.sec.gov/about/privacy-information). Source: company filings with the US Securities and Exchange Commission.

This dataset is updated quarterly: a scheduled job checks EDGAR for new 10-Q and 10-K filings on the 5th and 25th of each month and commits when the data change.
