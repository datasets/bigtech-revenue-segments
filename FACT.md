# Fact check: bigtech-revenue-segments

Claim (README "What stands out"): Nvidia's Data Center revenue was $89,023 million in the quarter to 26 July 2026 (fiscal Q2 2027), 8.6 times the $10,323 million of the same quarter three years earlier (to 30 July 2023). That is the fastest three-year growth of any segment or product line still reported (its series reaches the company's latest quarter) that had at least $1 billion of quarterly revenue at the start of the window. Compute & Networking (contains Data Center) 8.5 times; next, Alphabet Google Cloud segment 3.7 times, $8,411m (Q3 2023) to $30,709m (Q3 2026).

"Three years" = the same fiscal quarter 12 quarters earlier, for each series ending at its company's latest quarter. No `break_before` in either window. Other numbers in README and PACK reproduced below: row counts, the headline table and year-earlier values.

Recompute (run in the dataset root; Node 18+, no dependencies):

```sh
node <<'JS'
const fs=require("fs");
const csv=f=>{const t=fs.readFileSync(f,"utf8");const rows=[];let r=[],c="",q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'){if(t[i+1]=='"'){c+='"';i++}else q=false}else c+=ch}else if(ch=='"')q=true;else if(ch==","){r.push(c);c=""}else if(ch=="\n"){r.push(c);rows.push(r);r=[];c=""}else c+=ch}const[h,...b]=rows;return b.map(x=>Object.fromEntries(h.map((k,i)=>[k,x[i]])))};
const Q=csv("data/revenue-quarterly.csv"),Y=csv("data/revenue-annual.csv"),A=csv("data/revenue-all-reported.csv");
const key=r=>r.company+"|"+r.kind+"|"+r.member,qn=r=>+r.fiscal_year*4+ +r.fiscal_quarter[1];
const S={};for(const r of Q)(S[key(r)]??=[]).push(r);
const latestCo={};for(const r of Q)if(r.kind=="total")latestCo[r.company]=Math.max(latestCo[r.company]??0,qn(r));
const g=[];for(const rs of Object.values(S)){const last=rs.reduce((a,b)=>qn(b)>qn(a)?b:a);if(last.kind=="total"||qn(last)!=latestCo[last.company])continue;const base=rs.find(r=>qn(r)==qn(last)-12);if(!base||+base.value<1000)continue;g.push([(last.value/base.value).toFixed(2),last.company,last.series,last.kind,"FY"+base.fiscal_year+base.fiscal_quarter+" to "+base.period_end,+base.value,"FY"+last.fiscal_year+last.fiscal_quarter+" to "+last.period_end,+last.value,"breaks in window: "+rs.filter(r=>qn(r)>qn(base)&&qn(r)<=qn(last)&&r.break_before=="true").length])}
g.sort((a,b)=>b[0]-a[0]);
const head={};for(const r of Q)if(r.headline=="true"){const k=key(r);const p=head[k];if(!p||qn(r)>qn(p))head[k]=r}
const yago=r=>Q.find(x=>key(x)==key(r)&&qn(x)==qn(r)-4)?.value;
console.log({quarterlyRows:Q.length,series:Object.keys(S).length,annualRows:Y.length,auditFacts:A.length,auditFilings:new Set(A.map(r=>r.accession)).size,derivedQ4:Q.filter(r=>r.derived=="true").length,quarterlyBreaks:Q.filter(r=>r.break_before=="true").length,annualBreaks:Y.filter(r=>r.break_before=="true").length,headlineSeries:new Set(Q.filter(r=>r.headline=="true").map(key)).size});
console.log("Three-year growth to each company's latest quarter (lines still reported, >= $1bn at start):");for(const x of g.slice(0,5))console.log(" ",x.join(" | "));
console.log("Headline series, latest quarter (value, same quarter a year earlier):");for(const r of Object.values(head))console.log(" ",r.company,"|",r.series,"| FY"+r.fiscal_year,r.fiscal_quarter,"to",r.period_end,"|",r.value,"|",yago(r));
JS
```

Output:

```
{
  quarterlyRows: 2473,
  series: 90,
  annualRows: 691,
  auditFacts: 6197,
  auditFilings: 247,
  derivedQ4: 567,
  quarterlyBreaks: 91,
  annualBreaks: 26,
  headlineSeries: 13
}
Three-year growth to each company's latest quarter (lines still reported, >= $1bn at start):
  8.62 | Nvidia | Data Center | product | FY2024Q2 to 2023-07-30 | 10323 | FY2027Q2 to 2026-07-26 | 89023 | breaks in window: 0
  8.49 | Nvidia | Compute & Networking | segment | FY2024Q2 to 2023-07-30 | 10402 | FY2027Q2 to 2026-07-26 | 88299 | breaks in window: 0
  3.65 | Alphabet | Google Cloud | segment | FY2023Q3 to 2023-09-30 | 8411 | FY2026Q3 to 2026-09-30 | 30709 | breaks in window: 0
  2.55 | Nvidia | Graphics | segment | FY2024Q2 to 2023-07-30 | 3105 | FY2027Q2 to 2026-07-26 | 7922 | breaks in window: 0
  2.00 | Microsoft | Microsoft Cloud | product | FY2024Q1 to 2023-09-30 | 31900 | FY2027Q1 to 2026-09-30 | 63900 | breaks in window: 2
Headline series, latest quarter (value, same quarter a year earlier):
  Alphabet | Google Cloud | FY2026 Q3 to 2026-09-30 | 30709 | 15157
  Alphabet | Google Search & other | FY2026 Q3 to 2026-09-30 | 63350 | 56567
  Alphabet | YouTube ads | FY2026 Q3 to 2026-09-30 | 11207 | 10261
  Amazon | AWS | FY2026 Q3 to 2026-09-30 | 45984 | 33006
  Amazon | Advertising services | FY2026 Q3 to 2026-09-30 | 19637 | 17703
  Apple | iPhone | FY2026 Q4 to 2026-09-26 | 57583 | 49025
  Apple | Services | FY2026 Q4 to 2026-09-26 | 31573 | 28750
  Meta | Family of Apps | FY2026 Q3 to 2026-09-30 | 64158 | 50772
  Meta | Reality Labs | FY2026 Q3 to 2026-09-30 | 443 | 470
  Microsoft | Intelligent Cloud | FY2026 Q4 to 2026-06-30 | 39306 | 29878
  Microsoft | Azure | FY2027 Q1 to 2026-09-30 | 33165 | 22384
  Nvidia | Data Center | FY2027 Q2 to 2026-07-26 | 89023 | 41096
  Nvidia | Gaming | FY2026 Q4 to 2026-01-25 | 3727 | 2544
```

Port check against the earlier version (`datasets/sec-filings` `data/bigtech-revenue/revenue-annual.csv`, live at datahub.io/datapressr/bigtech-revenue-segments): same 691 keys (company, kind, member, fiscal_year); `value`, `accession`, `series`, `filed`, `is_aggregate`, `headline` and `break_before` identical in every row. Differences: `first_reported_accession` in 40 rows (fiscal 2016-2017, now citing the FY2017 10-Ks, which the earlier build did not read), `first_reported_value` in 6 of them and `restated` in 5.

```sh
python3 -I -c "import csv,collections;k=lambda r:(r['company'],r['kind'],r['member'],r['fiscal_year']);o={k(r):r for r in csv.DictReader(open('../sec-filings/data/bigtech-revenue/revenue-annual.csv'))};n={k(r):r for r in csv.DictReader(open('data/revenue-annual.csv'))};print(len(o),len(n),set(o)==set(n),collections.Counter(c for x in o for c in o[x] if o[x][c].lower()!=n[x][c].lower()))"
```

Things to check:

- Nvidia Data Center $89,023m (Q2 FY2027) in the 10-Q, accession 0001045810-26-000075, https://www.sec.gov/Archives/edgar/data/1045810/000104581026000075/nvda-20260726.htm; $10,323m (Q2 FY2024) in the 10-Q for Q2 FY2025 (accession 0001045810-24-000264), first reported in the Q2 FY2024 10-Q with the same figure.
- Alphabet Google Cloud $30,709m (Q3 2026), accession 0001652044-26-000084; $8,411m (Q3 2023).
- Fourth quarters are derived (10-K year minus the Q3 10-Q's nine months, `minus_accession`); spot-check a few against the companies' quarterly earnings releases, e.g. Amazon Advertising Q4 2023 = 46,906 - 32,252 = 14,654; Alphabet Google Cloud Q4 2021 = 19,206 - 13,665 = 5,541.
- New reporting in the latest filings: Microsoft's 10-Q 0001193125-26-436133 (segments Agents and Infra, Devices and Consumer; product line Azure) and Nvidia's fiscal 2027 10-Qs (Hyperscale + AI Clouds, Industrial, & Enterprise = Data Center; Data Center + Edge Computing = total).
- Member joins added for the 10-Qs (README Series notes): Alphabet GoogleCloudSegmentMember/GoogleServicesSegmentMember, Amazon AdvertisingServicesMember, Nvidia OEMIPMember, and Microsoft's Q3 FY2026 10-Q (0001193125-26-191507) tagging search and news advertising on SearchAdvertisingMember.
- The licence quote against https://www.sec.gov/about/privacy-information, section "Website Dissemination".
- Nvidia's 10-Q for the quarter to October 2026 was not on EDGAR on 29 November 2026 (submissions API checked), so Nvidia's latest quarter is Q2 FY2027.
