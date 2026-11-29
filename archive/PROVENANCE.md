# Provenance

Retrieved 2026-11-29 by `scripts/fetch.mjs` from SEC EDGAR, with 250 ms between requests (at most 4 a second; SEC's limit is 10). Publishers of the filings: Apple Inc. (CIK 0000320193), Alphabet Inc. (CIK 0001652044), Amazon.com, Inc. (CIK 0001018724), Microsoft Corporation (CIK 0000789019), Meta Platforms, Inc. (CIK 0001326801) and NVIDIA Corporation (CIK 0001045810), filed with the US Securities and Exchange Commission.

## User-Agent

SEC requires a User-Agent that names a contact email and returns HTTP 403 to the DataHub house User-Agent (`datahub-commons-refresh/1.0 (+https://github.com/datasets; hello@datahub.io)`). EDGAR requests therefore send `DataHub Research hello@datahub.io`, the User-Agent approved for SEC by Rufus Pollock on 20 November 2026 (Factory `docs/dataset-flow.md`, Fetching). No personal name or email is sent.

## What was fetched

1. Each company's filing list: `https://data.sec.gov/submissions/CIK##########.json` and, where it reaches back before April 2016, the older page it links (listed in `sources.json`).
2. Every 10-K for a fiscal year ending in 2017 or later and every 10-Q for a quarter ending in April 2016 or later (247 filings: 57 10-Ks and 190 10-Qs; amendments not used). For each: the filing index (`index.json`), the XBRL instance (inline XBRL `<doc>_htm.xml`, or the separate instance in older filings) and the label linkbase (`<doc>_lab.xml`).

`filings.csv` lists all 247 filings: ticker, company, accession, form, filing date, report date, main document and its URL, the URL, byte size and sha256 of the XBRL instance as downloaded, the URL and sha256 of the label linkbase, the number of revenue facts kept and the extract file. The raw instances (several hundred MB) are not kept; they are cached in `cache/` (git-ignored) and can be fetched again from the URLs, and the sha256 shows whether a document has changed. Later runs download only filings not yet listed here.

## Extracts (`facts/<accession>.csv`)

What the build reads from each filing: every fact for one of the revenue concepts `RevenueFromContractWithCustomerExcludingAssessedTax`, `Revenues`, `SalesRevenueNet` or `RevenueFromContractWithCustomerIncludingAssessedTax`, with a unit, whose period is a quarter (80-100 days), nine months (260-285 days) or a year (330-380 days), and whose context has no dimension (the total) or only `us-gaap:StatementBusinessSegmentsAxis` and/or `srt:ProductOrServiceAxis`, or only Microsoft's `msft:ProductsOrServicesSecondaryCategorizationAxis` (Microsoft Cloud). Contexts that also carry `srt:ConsolidationItemsAxis` are kept only when it is `us-gaap:OperatingSegmentsMember` (segment disclosures under ASU 2023-07), flagged in the `consolidated` column. Columns: concept, period class, start, end, segment member, product member, product axis, consolidated, value (USD, as tagged), and the company's label for the segment and product members from the filing's label linkbase (terse label if there is one, else the standard label).

`sources.json` records the retrieval date, User-Agent, the submissions URLs and counts.

## Licence

`pages/sec-privacy-information.html` is the SEC's "Privacy and Information Handling" page, https://www.sec.gov/about/privacy-information (sha256 `db549fd9d5146d1ae57e993a9af90199a0f41414754611117e8deea722485ca7`). Its section "Website Dissemination" says (quoted verbatim):

> Information presented on sec.gov is considered public information and may be copied or further distributed by users of the web site without the SEC’s permission. Please consider appropriate citation to the SEC as the source.

The filings are the companies' documents, made public through EDGAR. The dataset takes from them only revenue figures and the companies' names for their segments and product lines, which are facts and not protected by US copyright. On that basis the data are labelled public domain (`other-pd`), with the SEC and the companies' filings cited as the source. The earlier version of this dataset (datahub.io/datapressr/bigtech-revenue-segments) used ODC-PDDL-1.0 on the same reasoning; `other-pd` with the SEC's statement follows the Core convention for SEC data (as in datasets/tesla-deliveries). The CSVs are DataHub's compilation, not an official product of the companies or the SEC.
