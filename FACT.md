# Fact check: bigtech-revenue-segments

Claim (README "What stands out"): Nvidia Data Center had the fastest three-year growth among business lines still reported in each company's latest archived quarter, counting only lines with at least $1 billion of revenue in the same quarter three years earlier. Its quarterly revenue rose from $10,323 million in the quarter ending 30 July 2023 to $89,023 million in the quarter ending 26 July 2026, 8.6 times as much. Nvidia's Compute & Networking segment ranks second at 8.5 times. Alphabet's Google Cloud segment ranks third at 3.7 times, from $8,411 million in Q3 2023 to $30,709 million in Q3 2026. None of the known reporting changes (README) alters these three series within these comparison windows.

"Still reported" = the series reaches its company's latest quarter. Other numbers in README and PACK reproduced below: row counts, the headline table, year-earlier values, the corrected Alphabet Google segment quarters, the Nvidia Data Center aggregate comparatives, the segment-versus-total check and the Nvidia annual coverage. The Q4 rejection breakdown and concept-conflict count come from `node scripts/build.mjs --verbose` (second command).

Correction (29 November 2026, after an independent fact check): the first build took Alphabet's Google segment "other revenues" (tagged `RevenueFromContractWithCustomerExcludingAssessedTax` on the segment member) instead of the segment's full revenue (`Revenues`) in its 2018-2019 10-Qs, so 2017 Q1 to 2019 Q3 Google segment values were wrong and two derived Q4s exceeded Alphabet's total. The build now takes `Revenues` where the two concepts disagree and fails if any segment or product row exceeds its company's total. A second check (same day) found that the restored 2019 Q4s for Google, Google properties and Google Network subtracted original 2019 nine-month figures (with hedging) from FY2019 10-K annual figures (without hedging); the build now rejects such pairs and fails if any derived Q4 mixes bases. After a third check, those 2019 Q4s are derived from compatible inputs (FY2019 annual minus the recast nine months in the 2020 Q3 10-Q, both without hedging), and the heuristic `break_before` column was removed in favour of a hand-checked list of reporting changes in README.

Recompute (run in the dataset root; Node 18+, no dependencies):

```sh
node <<'JS'
const fs=require("fs");
const csv=f=>{const t=fs.readFileSync(f,"utf8");const rows=[];let r=[],c="",q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='"'){if(t[i+1]=='"'){c+='"';i++}else q=false}else c+=ch}else if(ch=='"')q=true;else if(ch==","){r.push(c);c=""}else if(ch=="\n"){r.push(c);rows.push(r);r=[];c=""}else c+=ch}const[h,...b]=rows;return b.map(x=>Object.fromEntries(h.map((k,i)=>[k,x[i]])))};
const Q=csv("data/revenue-quarterly.csv"),Y=csv("data/revenue-annual.csv"),A=csv("data/revenue-all-reported.csv");
const key=r=>r.company+"|"+r.kind+"|"+r.member,qn=r=>+r.fiscal_year*4+ +r.fiscal_quarter[1];
const S={};for(const r of Q)(S[key(r)]??=[]).push(r);
const latestCo={};for(const r of Q)if(r.kind=="total")latestCo[r.company]=Math.max(latestCo[r.company]??0,qn(r));
const g=[];for(const rs of Object.values(S)){const last=rs.reduce((a,b)=>qn(b)>qn(a)?b:a);if(last.kind=="total"||qn(last)!=latestCo[last.company])continue;const base=rs.find(r=>qn(r)==qn(last)-12);if(!base||+base.value<1000)continue;g.push([(last.value/base.value).toFixed(2),last.company,last.series,last.kind,"FY"+base.fiscal_year+base.fiscal_quarter+" to "+base.period_end,+base.value,"FY"+last.fiscal_year+last.fiscal_quarter+" to "+last.period_end,+last.value])}
g.sort((a,b)=>b[0]-a[0]);
const head={};for(const r of Q)if(r.headline=="true"){const k=key(r);const p=head[k];if(!p||qn(r)>qn(p))head[k]=r}
const yago=r=>Q.find(x=>key(x)==key(r)&&qn(x)==qn(r)-4)?.value;
console.log({quarterlyRows:Q.length,series:Object.keys(S).length,annualRows:Y.length,auditFacts:A.length,auditFilings:new Set(A.map(r=>r.accession)).size,derivedQ4:Q.filter(r=>r.derived=="true").length,headlineSeries:new Set(Q.filter(r=>r.headline=="true").map(key)).size});
console.log("Three-year growth to each company's latest quarter (lines still reported, >= $1bn at start):");for(const x of g.slice(0,5))console.log(" ",x.join(" | "));
console.log("Headline series, latest quarter (value, same quarter a year earlier):");for(const r of Object.values(head))console.log(" ",r.company,"|",r.series,"| FY"+r.fiscal_year,r.fiscal_quarter,"to",r.period_end,"|",r.value,"|",yago(r));
const tot={};for(const r of Q)if(r.kind=="total")tot[r.company+"|"+r.period_end]=+r.value;
console.log("Quarterly segment/product rows above their company's total:",Q.filter(r=>r.kind!="total"&&+r.value>tot[r.company+"|"+r.period_end]).length);
console.log("Alphabet Google segment (goog:GoogleInc.Member) quarters, value / Alphabet total:");for(const r of Q.filter(r=>r.member=="goog:GoogleInc.Member"))console.log(" ",r.fiscal_year,r.fiscal_quarter,r.value,"/",tot[r.company+"|"+r.period_end],r.derived=="true"?"(derived)":"");
const nv=m=>Object.fromEntries(Q.filter(r=>r.member==m&&r.fiscal_year=="2026"&&["Q1","Q2"].includes(r.fiscal_quarter)).map(r=>[r.fiscal_quarter,r]));
const dc=nv("nvda:DataCenterMember"),hy=nv("nvda:HyperscaleMember"),ai=nv("nvda:AICloudsIndustrialEnterpriseMember");
for(const q of["Q1","Q2"])console.log(" Nvidia FY2026",q,"Data Center",dc[q].value,"= Hyperscale",hy[q].value,"+ AI Clouds",ai[q].value,"=",+hy[q].value+ +ai[q].value,"| is_aggregate",dc[q].is_aggregate);
const fy=(c,s,y,q,k="product")=>Q.find(r=>r.company==c&&r.series==s&&r.kind==k&&r.fiscal_year==y&&r.fiscal_quarter==q);
const ann=(c,s,y,k)=>Y.find(r=>r.company==c&&r.series==s&&r.kind==k&&r.fiscal_year==y)?.value;
const fact=(acc,period,end,member)=>A.find(r=>r.accession==acc&&r.period==period&&r.period_end==end&&r.member_as_reported==member)?.value;
console.log("Alphabet 2019 Q4, FY2019 annual - recast nine months (0001652044-20-000050):");for(const [s,k,m] of [["Google","segment","goog:GoogleInc.Member"],["Google properties","product","goog:GooglePropertiesMember"],["Google Network","product","goog:GoogleNetworkMembersPropertiesMember"]]){const q=fy("Alphabet",s,"2019","Q4",k);console.log(" ",s,"Q4",q.value,"=",+q.value+ +fact("0001652044-20-000050","nine_months","2019-09-30",m),"-",fact("0001652044-20-000050","nine_months","2019-09-30",m),"| Q1-Q3:",["Q1","Q2","Q3"].map(x=>fy("Alphabet",s,"2019",x,k).value).join(", "))}
const mc=fy("Microsoft","Microsoft Cloud","2027","Q1");console.log("Microsoft Cloud FY2027 Q1",mc.value,"a year earlier",yago(mc));
console.log("Microsoft Intelligent Cloud annual FY2022",ann("Microsoft","Intelligent Cloud","2022","segment"),"FY2023",ann("Microsoft","Intelligent Cloud","2023","segment"));
console.log("Amazon total FY2019 Q4: derived",fy("Amazon","Total revenue","2019","Q4","total").value,"tagged in 10-K",fact(fy("Amazon","Total revenue","2019","Q4","total").accession,"quarter","2019-12-31","total"));
console.log("Nvidia product lines start: annual FY"+Math.min(...Y.filter(r=>r.company=="Nvidia"&&r.kind=="product").map(r=>+r.fiscal_year)),"quarterly FY"+Math.min(...Q.filter(r=>r.company=="Nvidia"&&r.kind=="product").map(r=>+r.fiscal_year)));
JS

node scripts/build.mjs --verbose | grep -E "^  rejected|concept conflicts|exceeds|tagged directly|four quarters vs|derived Q4s subtract" | sed -E 's/^  rejected .*\((.*)\)$/rejected: \1/' | sort | uniq -c
```

Output:

```
{
  quarterlyRows: 2477,
  series: 90,
  annualRows: 691,
  auditFacts: 6197,
  auditFilings: 247,
  derivedQ4: 571,
  headlineSeries: 13
}
Three-year growth to each company's latest quarter (lines still reported, >= $1bn at start):
  8.62 | Nvidia | Data Center | product | FY2024Q2 to 2023-07-30 | 10323 | FY2027Q2 to 2026-07-26 | 89023
  8.49 | Nvidia | Compute & Networking | segment | FY2024Q2 to 2023-07-30 | 10402 | FY2027Q2 to 2026-07-26 | 88299
  3.65 | Alphabet | Google Cloud | segment | FY2023Q3 to 2023-09-30 | 8411 | FY2026Q3 to 2026-09-30 | 30709
  2.55 | Nvidia | Graphics | segment | FY2024Q2 to 2023-07-30 | 3105 | FY2027Q2 to 2026-07-26 | 7922
  2.00 | Microsoft | Microsoft Cloud | product | FY2024Q1 to 2023-09-30 | 31900 | FY2027Q1 to 2026-09-30 | 63900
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
Quarterly segment/product rows above their company's total: 0
Alphabet Google segment (goog:GoogleInc.Member) quarters, value / Alphabet total:
  2016 Q1 20092 / 20257 
  2016 Q2 21315 / 21500 
  2016 Q3 22254 / 22451 
  2016 Q4 25802 / 26064 (derived)
  2017 Q1 24618 / 24750 
  2017 Q2 25913 / 26010 
  2017 Q3 27655 / 27772 
  2017 Q4 32192 / 32323 (derived)
  2018 Q1 30996 / 31146 
  2018 Q2 32512 / 32657 
  2018 Q3 33594 / 33740 
  2018 Q4 39122 / 39276 (derived)
  2019 Q1 36032 / 36339 
  2019 Q2 38674 / 38944 
  2019 Q3 40225 / 40499 
  2019 Q4 45812 / 46075 (derived)
  2020 Q1 40975 / 41159 
  2020 Q2 37998 / 38297 
  2020 Q3 46017 / 46173 
 Nvidia FY2026 Q1 Data Center 39112 = Hyperscale 17599 + AI Clouds 21513 = 39112 | is_aggregate true
 Nvidia FY2026 Q2 Data Center 41096 = Hyperscale 24168 + AI Clouds 16928 = 41096 | is_aggregate true
Alphabet 2019 Q4, FY2019 annual - recast nine months (0001652044-20-000050):
  Google Q4 45812 = 160743 - 114931 | Q1-Q3: 36032, 38674, 40225
  Google properties Q4 31902 = 113264 - 81362 | Q1-Q3: 25572, 27245, 28545
  Google Network Q4 6032 = 21547 - 15515 | Q1-Q3: 5015, 5249, 5251
Microsoft Cloud FY2027 Q1 63900 a year earlier 49100
Microsoft Intelligent Cloud annual FY2022 74965 FY2023 72944
Amazon total FY2019 Q4: derived 87436 tagged in 10-K 87437
Nvidia product lines start: annual FY2017 quarterly FY2019
   1 247 filings, 6197 reported facts; 691 annual rows; 2477 quarterly rows (571 derived Q4; of 16 fourth quarters tagged directly, 16 agree within 2, 15 exactly)
   1 checked: all 571 derived Q4s subtract nine months on the full year's basis
   1 checked: no segment or product row exceeds its company's total revenue for the period
   1 concept conflicts resolved to Revenues: 10
   1 four quarters vs the 10-K year used: 571 within 2 (535 exactly), 0 differ; vs the latest annual figure: 24 differ by more than 2, 60 differ at all (later re-casts)
   3 rejected: full year and nine months on different bases
   3 rejected: negative
   7 rejected: only one re-cast
   4 rejected: quarters do not sum to nine months
  34 rejected: quarters missing
   4 rejected: tagged differently
```

Port check against the earlier version (`datasets/sec-filings` `data/bigtech-revenue/revenue-annual.csv`, live at datahub.io/datapressr/bigtech-revenue-segments): same 691 keys (company, kind, member, fiscal_year); `value`, `accession`, `series`, `filed`, `is_aggregate` and `headline` identical in every row (the earlier version's `break_before` column is no longer included). Differences: `first_reported_accession` in 40 rows (fiscal 2016-2017, now citing the FY2017 10-Ks, which the earlier build did not read), `first_reported_value` in 6 of them and `restated` in 5.

```sh
python3 -I -c "import csv,collections;k=lambda r:(r['company'],r['kind'],r['member'],r['fiscal_year']);o={k(r):r for r in csv.DictReader(open('../sec-filings/data/bigtech-revenue/revenue-annual.csv'))};n={k(r):r for r in csv.DictReader(open('data/revenue-annual.csv'))};print(len(o),len(n),set(o)==set(n),collections.Counter(c for x in o for c in o[x] if c in n[x] and o[x][c].lower()!=n[x][c].lower()))"
```

Things to check:

- Nvidia Data Center $89,023m (Q2 FY2027) in the 10-Q, accession 0001045810-26-000075, https://www.sec.gov/Archives/edgar/data/1045810/000104581026000075/nvda-20260726.htm; $10,323m (Q2 FY2024) in the 10-Q for Q2 FY2025 (accession 0001045810-24-000264), first reported in the Q2 FY2024 10-Q with the same figure.
- Alphabet Google Cloud $30,709m (Q3 2026), accession 0001652044-26-000084; $8,411m (Q3 2023).
- Fourth quarters are derived (10-K year minus the Q3 10-Q's nine months, `minus_accession`); spot-check a few against the companies' quarterly earnings releases, e.g. Amazon Advertising Q4 2023 = 46,906 - 32,252 = 14,654; Alphabet Google Cloud Q4 2021 = 19,206 - 13,665 = 5,541.
- New reporting in the latest filings: Microsoft's 10-Q 0001193125-26-436133 (segments Agents and Infra, Devices and Consumer; product line Azure) and Nvidia's fiscal 2027 10-Qs (Hyperscale + AI Clouds, Industrial, & Enterprise = Data Center; Data Center + Edge Computing = total).
- Member joins added for the 10-Qs (README Series notes): Alphabet GoogleCloudSegmentMember/GoogleServicesSegmentMember, Amazon AdvertisingServicesMember, Nvidia OEMIPMember, and Microsoft's Q3 FY2026 10-Q (0001193125-26-191507) tagging search and news advertising on SearchAdvertisingMember.
- The licence quote against https://www.sec.gov/about/privacy-information, section "Website Dissemination".
- The archive retrieved on 29 November 2026 contains Nvidia filings through the quarter ending 26 July 2026 (Q2 FY2027). Completeness against the live EDGAR submissions list requires network verification.
- Alphabet Google segment, corrected: 2018 Q2 = 32,512 (`Revenues`, 10-Q 0001652044-18-000027; the 4,425 tagged `RevenueFromContractWithCustomerExcludingAssessedTax` on the same member is Google's other revenues); 2017 Q4 = 110,378 - 78,186 = 32,192; 2018 Q4 = 136,224 - 97,102 = 39,122.
