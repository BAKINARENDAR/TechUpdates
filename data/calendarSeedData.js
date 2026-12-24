const MONTH_META = {
  'dec-jan': { order: 1, label: 'Dec 2026 – Jan 2027', short: 'Dec–Jan', tag: 'Immediate 6M & Wave 1', gcalMonth: 1 },
  feb: { order: 2, label: 'February 2027', short: 'Feb', tag: 'HackWithInfy & Early Waves', gcalMonth: 2 },
  mar: { order: 3, label: 'March 2027', short: 'Mar', tag: 'GSoC, JPMC CFG & GS ECHP', gcalMonth: 3 },
  'apr-may': { order: 4, label: 'April – May 2027', short: 'Apr–May', tag: 'Hackathons & Priority Drives', gcalMonth: 4 },
  jun: { order: 5, label: 'June 2027', short: 'Jun', tag: 'Flipkart GRiD, Sparkathon & Google', gcalMonth: 6 },
  jul: { order: 6, label: 'July 2027', short: 'Jul', tag: '2028 FT Season & 2029 Intern Kickoff', gcalMonth: 7 },
  aug: { order: 7, label: 'August 2027', short: 'Aug', tag: 'Peak Big-Tech & Bank Hiring Surge', gcalMonth: 8 },
  sep: { order: 8, label: 'September 2027', short: 'Sep', tag: 'Microsoft, Uber HackTag & Mass Drives', gcalMonth: 9 },
  oct: { order: 9, label: 'October 2027', short: 'Oct', tag: 'Sigmoid 6M, Sparkplug & Campus OAs', gcalMonth: 10 },
  'nov-dec': { order: 10, label: 'November – December 2027', short: 'Nov–Dec', tag: 'PayPal, Zepto & Next-Cycle Openings', gcalMonth: 11 },
  rolling: { order: 11, label: 'Rolling / Campus Drives', short: 'Rolling', tag: 'No Fixed Month — Placement Cell & Referrals', gcalMonth: 7 }
};

const toSlug = (str) =>
  String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 95);

const faviconFor = (domain) =>
  domain ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128` : '';

// Tuple: [monthKey, company, program, domain, track, typeLabel, platform, batches, batchLabel, stipend, highPay, status, dateLabel, gcalDay, notes]
const RAW_ROWS = [
  // 1. DEC 2026 - JAN 2027
  ['dec-jan', 'Amazon', 'SDE-I Intern (6 Months, Jul–Dec 2027)', 'amazon.com', 'Internship', '6-Month Intern', 'amazon.jobs', ['2028'], '2028', '~₹1.1L/mo (reported)', true, 'Open Now', 'Posted 14 Dec', 1, '6-month SDE internship for Jul–Dec 2027 with strong PPO conversion track.'],
  ['dec-jan', 'Agoda', 'SWE Intern (Wave 1: Summer / Mid-Year)', 'agoda.com', 'Internship', 'Internship', 'Agoda Careers / LinkedIn', ['2027', '2028'], '2027 / 2028', 'Gurgaon ~₹50k–₹80k/mo · Bangkok ~₹1L–₹1.4L/mo + flights & housing (reported)', true, 'Expected', 'Jan – Mar (Wave 1 of 2)', 10, 'Agoda opens SWE internships twice a year: Wave 1 in Jan–Mar and Wave 2 in Aug–Oct. Bangkok HQ offers visa, flights & accommodation.'],
  ['dec-jan', 'Flipkart', 'Girls Wanna Code', 'flipkart.com', 'Diversity', 'Diversity → Intern', 'MyCareernet', ['2028', '2029'], '2028 / 2029 (Women)', '₹1L – ₹1.25L/mo (reported)', true, 'Expected', 'Dec – Jan', 5, 'Flagship women-in-tech mentorship & summer internship hiring track by Flipkart.'],
  ['dec-jan', 'Google', 'Associate Software Dev Intern (formerly STEP)', 'google.com', 'Internship', '2nd-Year Intern', 'Google Careers', ['2029'], '2029 (2nd Yr)', '~₹80k – ₹1.25L/mo (reported)', true, 'Expected', 'Dec – Jan', 5, 'Early-career internship for 2nd-year CS/IT undergraduates; strong pathway to Summer SWE return offer.'],
  ['dec-jan', 'LinkedIn', 'CoachIn Program', 'linkedin.com', 'Diversity', 'Diversity → Intern', 'LinkedIn Careers', ['2029'], '2029 (Women)', 'Mentorship → ~₹80k/mo intern PPO (reported)', true, 'Expected', 'Dec – Jan', 5, '1:1 mentorship program for 2nd-year women engineers leading directly to summer internship interviews.'],
  ['dec-jan', 'Uber', 'She++ / UberSTAR', 'uber.com', 'Diversity', 'Diversity → Intern', 'Uber Careers', ['2029'], '2029 (Women / Underrep.)', 'Event in Mar → ~₹1.6L–₹1.77L/mo intern route (reported)', true, 'Expected', 'Dec – Jan (Event Mar)', 8, 'Diversity networking summit and UberSTAR early-talent SWE internship pipeline.'],
  ['dec-jan', 'Juspay', 'Hiring Challenge (Winter Wave)', 'juspay.in', 'Challenge', 'Hiring Challenge', 'Unstop', ['2027', '2028'], '2027 / 2028', '₹40k/mo intern → ₹21–₹27 LPA FTE', true, 'Expected', 'Jan – Feb', 12, 'Multi-round graph/trees OA + Tree of Space hackathon leading to SDE-1 / Intern offers.'],
  ['dec-jan', 'ServiceNow', 'Code to Win', 'servicenow.com', 'Diversity', 'Diversity Challenge', 'ServiceNow / Unstop', ['2028', '2029'], '2028 / 2029 (Women)', 'Prizes + ~₹70k–₹80k/mo intern PPI (reported)', true, 'Expected', 'Jan', 15, 'Women coding challenge with direct PPIs for ServiceNow India engineering internships.'],
  ['dec-jan', 'Hero MotoCorp', 'Hero Campus Challenge', 'heromotocorp.com', 'Challenge', 'Case / Hackathon', 'Unstop', ['2027', '2028', '2029', '2030+'], 'Any UG / PG', '₹25L prize pool + PPIs', false, 'Expected', 'Dec – Jan (Finale Mar)', 10, 'National innovation & engineering challenge with pre-placement interviews.'],
  ['dec-jan', 'Tata Group', 'Tata Crucible Campus Quiz', 'tata.com', 'Challenge', 'Quiz → Intern', 'Unstop / Internshala', ['2027', '2028', '2029', '2030+'], 'All UG / PG', '₹2.5L + Tata Internship', false, 'Open Now', 'Prelims till 30 Jan (Unstop: 23 Jan)', 15, 'India’s largest campus quiz offering cash prizes and Tata group internship opportunities.'],
  ['dec-jan', 'TCS', 'CodeVita Season 14', 'tcs.com', 'Challenge', 'Coding Contest', 'codevita.tcsapps.com', ['2027', '2028', '2029', '2030+'], '2027 – 2030', '$20k pool + Ninja/Digital/Prime interviews', false, 'Confirmed', 'Round 2: 8–9 Jan', 8, 'Global coding contest; top rankers earn direct TCS Prime / Digital / Ninja interview invites.'],
  ['dec-jan', 'TCS', 'TCS iON NQT (Jan Window)', 'tcsion.com', 'Full-Time', 'Hiring Test', 'TCS iON', ['2026', '2027', '2028'], '2022 – 2028', 'Ninja ₹3.4 / Digital ₹7.1–₹7.3 / Prime ₹9.1–₹9.3 LPA', false, 'Open Now', 'Apply by 13 Jan (Test 25 Jan)', 13, 'National Qualifier Test accepted across TCS and partner IT recruiters.'],
  ['dec-jan', 'HCLTech', 'AMPlified S2 (Cybersecurity)', 'hcltech.com', 'Challenge', 'Hackathon', 'HackerEarth', ['2027', '2028', '2029'], 'Partner Colleges', 'MacBook, iPads + hiring visibility', false, 'Open Now', '26 Dec – 31 Jan', 15, 'Cybersecurity engineering hackathon hosted on HackerEarth.'],
  ['dec-jan', 'Razorpay', 'AI Buildathon', 'razorpay.com', 'Challenge', 'Internship Challenge', 'razorpay.com', ['2027', '2028', '2029'], '2027 – 2029', '₹75k/mo intern', true, 'Open Now', 'Rolling', 10, 'Hands-on AI product buildathon converting winners into Razorpay engineering interns.'],
  ['dec-jan', 'Quadeye', '2027 Quant / SDE Intern', 'quadeye.com', 'Internship', 'Quant / SDE Intern', 'quadeye.com', ['2028'], '2028', '~₹2L – ₹2.5L/mo (reported)', true, 'Open Now', 'Posted Dec', 1, 'High-frequency trading & low-latency C++ systems/quant summer internship.'],
  ['dec-jan', 'NatWest Group', 'HeadStart Interns 2027', 'natwestgroup.com', 'Internship', 'Internship', 'NatWest Careers', ['2028'], '2028', '~₹40k – ₹50k/mo (reported)', false, 'Open Now', 'Opened 18 Dec', 1, 'Software engineering & technology summer internship program in Gurgaon/Bengaluru/Chennai.'],
  ['dec-jan', 'CME Group', 'Quant Risk Dev Intern', 'cmegroup.com', 'Internship', 'Internship', 'CME Careers', ['2028'], '2028', '~₹50k – ₹65k/mo (reported)', false, 'Open Now', 'Opened 22 Dec', 1, 'Quantitative risk & financial software engineering summer internship.'],
  ['dec-jan', 'Cisco', 'Women Internship Program (CWIP)', 'cisco.com', 'Diversity', 'Diversity Intern', 'Placement Cell', ['2029'], '2029 (Women, 4th Sem)', '~₹35.6k/mo (reported)', false, 'Expected', 'Reg Jan, Test Feb', 15, 'Early women engineering internship via partner placement cells with Cisco return track.'],
  ['dec-jan', 'Postman', 'SWE Intern', 'postman.com', 'Internship', 'Internship', 'Campus / Greenhouse', ['2028'], '2028', '~₹60k – ₹80k/mo (reported)', true, 'Expected', 'Late Jan', 22, 'Backend / full-stack engineering internship with strong API engineering focus.'],
  ['dec-jan', 'NVIDIA', 'Summer Intern (SWE / AI / Hardware)', 'nvidia.com', 'Internship', 'Internship', 'Workday (NVIDIA)', ['2028'], '2028', '~₹65k – ₹85k/mo (reported)', true, 'Expected', 'Rolling Dec – Feb', 10, 'Systems software, CUDA/AI, and hardware verification internships across Bengaluru, Pune & Hyderabad.'],
  ['dec-jan', 'Qualcomm', 'Interim Engineering Intern', 'qualcomm.com', 'Internship', 'Internship', 'Eightfold (Qualcomm)', ['2028'], '2028', '~₹45k – ₹60k/mo (reported)', false, 'Expected', 'Rolling Jan – Mar', 15, 'Embedded, firmware, ML, and software internships in Hyderabad, Bengaluru & Chennai.'],
  ['dec-jan', 'Zoho', 'Off-Campus Drive (Software Dev / QA)', 'zoho.com', 'Full-Time', 'Full-Time / Intern', 'Zoho Careers', ['2026', '2027'], '2026 / 2027', '₹20k–₹25k/mo intern · ₹5.6–₹8.4 LPA FTE', false, 'Expected', 'Jan – Mar', 18, 'Direct off-campus coding & C/Java LLD drive across Tamil Nadu and pan-India hubs.'],
  ['dec-jan', 'KDE', 'Season of KDE', 'kde.org', 'Open Source', 'Open Source', 'KDE', ['2027', '2028', '2029', '2030+'], 'Any Batch', 'Unpaid (Mentorship + Certificate)', false, 'Open Now', 'Closes 14 Jan', 10, 'Beginner-friendly open-source mentorship ideal as a stepping stone to GSoC.'],
  ['dec-jan', 'Linux Foundation', 'LFX RISC-V Spring Mentorship', 'linuxfoundation.org', 'Open Source', 'Open Source', 'LFX Mentorship', ['2027', '2028', '2029', '2030+'], 'Any Batch', '$3,000 (India tier)', true, 'Confirmed', '8 Jan – 7 Feb', 8, 'Paid remote open-source mentorship on RISC-V toolchains and kernels.'],
  ['dec-jan', 'Summer of Bitcoin', 'Summer of Bitcoin', 'summerofbitcoin.org', 'Open Source', 'Open Source', 'summerofbitcoin.org', ['2027', '2028', '2029', '2030+'], 'Any Batch', '$3,000 (in BTC)', true, 'Expected', 'Jan – Feb', 15, 'Global remote internship contributing to Bitcoin open-source software & design.'],
  ['dec-jan', 'IASc–INSA–NASI', 'Summer Research Fellowship (SRFP)', 'ias.ac.in', 'PSU / Research', 'Govt Research', 'webjapps.ias.ac.in', ['2028', '2029'], '2028 / 2029', '~₹12.5k – ₹15k/mo', false, 'Expected', 'Closes ~Jan (opens Nov)', 10, 'Prestigious 8-week research fellowship at IISc, IITs, and national labs.'],

  // 2. FEBRUARY 2027
  ['feb', 'Infosys', 'HackWithInfy', 'infosys.com', 'Challenge', 'Hiring Challenge', 'Infosys / Placement Cell', ['2028'], '2028', 'SP ₹10 / ₹16 / ₹21 LPA · DSE ₹6.25 LPA', true, 'Expected', 'Opens ~6 Feb', 6, 'Infosys flagship competitive coding contest for pre-final year students hiring for SP & DSE roles.'],
  ['feb', 'Flipkart', 'Flipkart Runway (Women)', 'flipkart.com', 'Diversity', 'Diversity → Intern', 'Unstop / MyCareernet', ['2029'], '2029 (2nd Yr Women)', '₹1L/mo Summer Intern (reported)', true, 'Expected', 'Feb – Mar', 12, 'Early-career diversity program for 2nd-year women offering direct Flipkart summer internships.'],
  ['feb', 'CNCF / LFX', 'LFX CNCF Term 1', 'cncf.io', 'Open Source', 'Open Source', 'LFX Mentorship', ['2027', '2028', '2029', '2030+'], 'Any Batch', '$3,000 (India tier)', true, 'Confirmed', 'Apply 3 – 16 Feb', 3, 'Paid cloud-native open-source mentorship (Kubernetes, Prometheus, Envoy, etc.).'],
  ['feb', 'Outreachy', 'Outreachy (May Cohort)', 'outreachy.org', 'Open Source', 'Open Source', 'outreachy.org', ['2027', '2028', '2029', '2030+'], 'Any (Underrep.)', '$7,000', true, 'Expected', 'Early Feb', 5, 'Remote paid open-source & open-science internship for underrepresented groups in tech.'],
  ['feb', 'Citadel Securities', 'Discover India', 'citadelsecurities.com', 'Challenge', 'Quant Program', 'Citadel Securities', ['2028', '2029'], 'IITs, Dec 2028+', 'Sponsored Hong Kong trip + fast-track', true, 'Confirmed', 'Deadline 14 Feb', 14, 'Exclusive quantitative engineering & trading discovery program.'],
  ['feb', 'GATE / PSUs', 'GATE 2027 → GAIL, ONGC, IOCL, NTPC', 'iitm.ac.in', 'PSU / Research', 'Exam → PSU FTE', 'gate2027.iitm.ac.in', ['2027', '2028'], '2027 / 2028', '₹16 – ₹22 LPA PSU Pay Scales', false, 'Confirmed', 'Exams 6–21 Feb (GAIL: 17 Feb–18 Mar)', 6, 'National exam gateway to PSU Engineer Trainee roles and M.Tech admissions.'],
  ['feb', 'TCS', 'TCS iON NQT (Feb Window)', 'tcsion.com', 'Full-Time', 'Hiring Test', 'TCS iON', ['2026', '2027', '2028'], '2022 – 2028', 'Ninja ₹3.4 / Digital ₹7.1–₹7.3 / Prime ₹9.1–₹9.3 LPA', false, 'Confirmed', '19 Feb Test', 19, 'February cycle of TCS iON National Qualifier Test.'],
  ['feb', 'American Express', 'CodeStreet / Campus Intern', 'americanexpress.com', 'Challenge', 'Hackathon / Intern', 'AmEx Careers / Unstop', ['2028'], '2028', '~₹70k – ₹85k/mo (reported)', true, 'Expected', 'Feb – Mar', 14, 'FinTech engineering hackathon & summer intern hiring pathway.'],
  ['feb', 'IIT Roorkee / Kanpur', 'SPARK & SURGE Summer Research', 'iitr.ac.in', 'PSU / Research', 'Research Intern', 'IIT Portals', ['2028', '2029'], '2028 / 2029', '₹2.5k/week (~₹10k/mo) + hostel', false, 'Expected', 'Feb – Mar', 10, 'Funded 8-week summer undergraduate research internships at IIT Roorkee & IIT Kanpur.'],
  ['feb', 'Intel / AMD / Micron', 'Semiconductor Student Internships', 'intel.com', 'Internship', 'Semicon Intern', 'Workday / Company Portals', ['2028'], '2028', '₹35k – ₹55k/mo (reported)', false, 'Expected', 'Feb – Apr', 15, 'Systems, RTL, firmware, and software internships across Bengaluru & Hyderabad R&D centers.'],
  ['feb', 'Samsung', 'Samsung PRISM', 'samsung.com', 'PSU / Research', 'R&D Mentorship', 'Partner Colleges', ['2028'], '2028', 'Project grant + SRIB PPI (~₹50k/mo)', false, 'Expected', 'Feb – Mar', 18, 'University-industry R&D collaboration program providing direct Samsung R&D interview opportunities.'],
  ['feb', 'Mercari / Rakuten', 'Japan Tech Global Hiring (Spring)', 'mercari.com', 'Full-Time', 'Global Intern / FTE', 'Mercari / Connect Job / Unstop', ['2028'], '2028', '¥300k+/mo intern · ¥6M–¥7.5M/yr FTE (reported)', true, 'Expected', 'Feb – Apr', 20, 'Tokyo-based English-speaking software engineering roles hiring Indian undergrads.'],
  ['feb', 'HashedIn by Deloitte', 'Off-Campus SWE (6M Intern → FTE)', 'hashedin.com', 'Full-Time', '6M Intern → FTE', 'Deloitte / Campus', ['2027', '2028'], '2027 / 2028', '₹25k/mo intern → ₹8.1 LPA FTE (reported)', false, 'Expected', 'Feb – Mar', 12, 'Intensive 2-month bootcamp + 6-month internship converting to SDE-1.'],
  ['feb', 'Swiggy / PhonePe / Meesho', 'Off-Cycle Spring Internships', 'swiggy.com', 'Internship', 'Internship', 'Greenhouse / Lever / LinkedIn', ['2027', '2028'], '2027 / 2028', '₹50k – ₹80k/mo (reported)', true, 'Expected', 'Rolling Feb – Apr', 15, 'Team-specific backend, frontend, and data internships posted directly on ATS boards.'],

  // 3. MARCH 2027
  ['mar', 'Google', 'Google Summer of Code (GSoC)', 'summerofcode.withgoogle.com', 'Open Source', 'Open Source', 'GSoC Portal', ['2027', '2028', '2029', '2030+'], 'Any (18+)', '$750 / $1,500 / $3,000', true, 'Confirmed', 'Apply 15 – 30 Mar', 15, 'World’s most recognized remote open-source coding program across 180+ orgs.'],
  ['mar', 'JPMorgan Chase', 'Code for Good (CFG)', 'jpmorganchase.com', 'Challenge', 'Hackathon → Intern', 'JPMC + HackerRank', ['2029'], '2029', '~₹75k–₹85k/mo intern → ₹19.75 LPA FTE (reported)', true, 'Expected', 'Reg ~8 Mar, OA late Mar', 8, 'Primary hiring channel for JPMC Software Engineer Program (SEP) summer internships.'],
  ['mar', 'Goldman Sachs', 'Engineering Campus Hiring (ECHP)', 'goldmansachs.com', 'Full-Time', 'Hiring Program', 'GS Careers', ['2028', '2029'], '2028 (FT) / 2029 (Intern)', 'Intern ~₹75k–₹1L/mo · FT ₹23–₹25 LPA (reported)', true, 'Expected', 'Reg ~7 – 23 Mar', 7, 'Off-campus engineering hiring program with aptitude + DSA OA leading to Summer Analyst / New Analyst.'],
  ['mar', 'American Express', 'Makeathon (Women)', 'americanexpress.com', 'Diversity', 'Diversity Hackathon', 'Unstop / AmEx', ['2028', '2029'], '2028 / 2029 (Women)', 'Prizes + ~₹70k–₹85k/mo intern PPI (reported)', true, 'Expected', 'Mar – Apr', 12, 'Women’s innovation hackathon converting finalists into AmEx engineering interns.'],
  ['mar', 'WorldQuant', 'BRAIN IQC (International Quant Championship)', 'worldquant.com', 'Challenge', 'Quant Contest', 'WorldQuant BRAIN', ['2027', '2028', '2029', '2030+'], 'Any Batch', '$100k pool + Research Consultant / Intern PPI', true, 'Expected', 'Mid-Mar – May', 15, 'Alpha-building quantitative finance competition open to all Indian colleges.'],
  ['mar', 'GirlScript', 'GirlScript Summer of Code (GSSoC)', 'girlscript.tech', 'Open Source', 'Open Source', 'gssoc.girlscript.org', ['2027', '2028', '2029', '2030+'], 'Any Batch', 'Unpaid (Swag & Prizes)', false, 'Expected', 'Late Mar', 25, '3-month beginner-friendly open-source program for college developers.'],
  ['mar', 'TCS', 'CodeVita S14 Grand Finale', 'tcs.com', 'Challenge', 'Contest Finale', 'TCS', ['2027', '2028', '2029', '2030+'], '2027 – 2030', '$20k prize pool + direct interviews', false, 'Confirmed', '4 Mar', 4, 'Season 14 Grand Finale for shortlisted Round 2 finalists.'],
  ['mar', 'POWERGRID / BARC / ISRO', 'GATE Results & PSU / Scientist Drives', 'powergrid.in', 'PSU / Research', 'PSU Hiring', 'PSU Portals', ['2027', '2028'], '2027 / 2028', '₹16 – ₹20 LPA PSU Pay Scales', false, 'Confirmed', 'GATE Result 19 Mar; Apps Mar–Apr', 19, 'PSU Executive Trainee and Scientific Officer portals open right after GATE scores drop.'],
  ['mar', 'Groww', 'SDE Intern (Wave 1)', 'groww.in', 'Internship', 'Internship', 'Groww / LinkedIn Referral', ['2027', '2028'], '2027 / 2028', '₹50k – ₹60k/mo (reported)', false, 'Expected', 'Mar', 15, 'Groww regularly hires SDE interns via referral posts in March, July, and September.'],
  ['mar', 'SAP Labs', 'SAP iXp Internship', 'sap.com', 'Internship', 'Internship', 'SAP Careers', ['2028'], '2028', '~₹35k – ₹45k/mo (reported)', false, 'Expected', 'Mar – Apr', 18, 'Software engineering, cloud, and AI internships at SAP Labs India (Bengaluru).'],
  ['mar', 'Zscaler / BrowserStack', 'Off-Cycle Engineering Interns', 'zscaler.com', 'Internship', 'Internship', 'Greenhouse / Lever', ['2027', '2028'], '2027 / 2028', '₹40k – ₹75k/mo (reported)', true, 'Expected', 'Mar – Apr', 15, 'Cloud security and developer-tools engineering internships posted on Greenhouse/Lever.'],
  ['mar', 'Rubrik / Cohesity / Nutanix', 'Systems & Cloud Interns', 'rubrik.com', 'Internship', 'Internship', 'Greenhouse / Eightfold', ['2028'], '2028', '₹80k – ₹1.5L/mo (reported)', true, 'Expected', 'Mar – May', 20, 'High-bar distributed systems, C++/Go, and data security internships in Bengaluru/Pune.'],

  // 4. APRIL - MAY 2027
  ['apr-may', 'Google', 'Google Girl Hackathon', 'google.com', 'Diversity', 'Diversity Hackathon', 'Google / Unstop', ['2028', '2029', '2030+'], '2028 – 2030 (Women)', 'Prizes + SWE Intern PPI (~₹1.1L–₹1.25L/mo)', true, 'Expected', 'Apr – May', 10, 'Women-only hackathon featuring learning cohorts, coding rounds, and SWE intern interviews.'],
  ['apr-may', 'Goldman Sachs', 'India Hackathon', 'goldmansachs.com', 'Challenge', 'Hackathon → PPI', 'GS Careers', ['2028', '2029'], '2028 / 2029', 'Prizes + PPI (~₹75k–₹1L/mo / ₹23–₹25 LPA)', true, 'Expected', 'Apr – May', 15, 'Algorithmic & applied ML hackathon open to Indian engineering students.'],
  ['apr-may', 'Amazon', 'Amazon HackOn', 'amazon.com', 'Challenge', 'Hackathon → PPI', 'Unstop', ['2028', '2029'], '2028 / 2029 (CGPA 6.5+)', '₹2.25L pool + SDE Intern / FTE PPIs (~₹1.1L/mo)', true, 'Expected', 'May (Finale Jul)', 10, 'Pan-India coding & prototype hackathon with direct Amazon SDE interview opportunities.'],
  ['apr-may', 'Salesforce', 'Futureforce AI Challenge', 'salesforce.com', 'Challenge', 'Challenge → Intern', 'Salesforce', ['2029'], '2029', 'Prizes + ~₹90k–₹1L/mo intern PPI (reported)', true, 'Expected', 'Deadline ~Apr', 18, 'AI/agent engineering challenge opening doors to Salesforce Futureforce internships.'],
  ['apr-may', 'Microsoft', 'Applied Sciences Intern', 'microsoft.com', 'Internship', 'Research Intern', 'Microsoft Careers', ['2028'], '2028 (Pre-Final)', '~₹1.25L/mo (reported)', true, 'Confirmed', 'Deadline 24 Apr', 15, 'Applied ML, NLP, and research engineering internship at Microsoft IDC.'],
  ['apr-may', 'Linux Foundation', 'LFX Summer Term', 'linuxfoundation.org', 'Open Source', 'Open Source', 'LFX Mentorship', ['2027', '2028', '2029', '2030+'], 'Any Batch', '$3,000 (India tier)', true, 'Expected', 'Mid-Apr', 15, 'Summer mentorship cycle across Linux kernel, CNCF, and Hyperledger projects.'],
  ['apr-may', 'Code for GovTech', 'C4GT Dedicated Mentoring Program', 'codeforgovtech.in', 'Open Source', 'Open Source / DPI', 'codeforgovtech.in / Unstop', ['2027', '2028', '2029', '2030+'], 'Any UG / PG', '₹1L total (2 months)', false, 'Expected', 'Apr – May', 12, 'Build India’s Digital Public Infrastructure (DPI) open-source projects with stipends.'],
  ['apr-may', 'TCS', 'Free NQT (Priority / Prime Window)', 'tcs.com', 'Full-Time', 'Hiring Test', 'TCS NextStep', ['2027', '2028'], '2027 / 2028', 'Ninja ₹3.4 / Digital ₹7.1–₹7.3 / Prime ₹9.1–₹9.3 LPA', false, 'Expected', 'Apr – May', 20, 'Official free TCS hiring NQT conducted directly through TCS NextStep.'],
  ['apr-may', 'Infosys', 'SP & DSE Off-Campus Drive', 'infosys.com', 'Full-Time', 'Full-Time', 'Infosys Surveys / Portal', ['2027', '2028'], '2027 / 2028', 'SP ₹9.5 LPA · DSE ₹6.25 LPA', false, 'Expected', 'Apr – May', 15, 'Direct off-campus assessment for Specialist Programmer and Digital Specialist Engineer roles.'],
  ['apr-may', 'IBM', 'Off-Campus Associate System Engineer', 'ibm.com', 'Full-Time', 'Full-Time', 'IBM Careers', ['2027'], '2027', '₹4.5 LPA', false, 'Expected', 'Apr – May', 10, 'Pan-India off-campus fresher hiring via IBM’s coding + cognitive assessment.'],
  ['apr-may', 'Cisco', 'Cisco Ideathon (NetAcad Prereqs)', 'cisco.com', 'Challenge', 'Hiring Challenge', 'Cisco NetAcad', ['2028'], '2028', '~₹90k–₹1L/mo intern · ~₹24–₹29 LPA FTE (reported)', true, 'Expected', 'May – Jun', 15, 'Requires completing Cisco NetAcad prerequisite courses (Networking Essentials / Python / Cyber) before screening.'],

  // 5. JUNE 2027
  ['jun', 'Flipkart', 'Flipkart GRiD 9.0', 'flipkart.com', 'Challenge', 'Hiring Challenge', 'MyCareernet', ['2028', '2029', '2030+'], '2028 – 2031', 'Intern ₹1L/mo · SDE-1 ₹32 LPA (2024 figures)', true, 'Expected', 'June (Flipkart: June 2027)', 10, 'India’s biggest engineering campus challenge across Software Development, InfoSec & Robotics tracks.'],
  ['jun', 'Walmart', 'Walmart Sparkathon', 'walmart.com', 'Challenge', 'Hackathon → PPI', 'Walmart / Unstop', ['2028', '2029'], '2028 / 2029 (Pre-Final & Final)', 'Up to ₹2.9L prizes + PPI (Intern ₹1L/mo · SDE ~₹18–₹23 LPA)', true, 'Expected', 'Jun – Jul', 12, 'Open innovation hackathon by Walmart Global Tech India offering direct SWE intern & full-time interviews.'],
  ['jun', 'Amazon', 'Amazon ML Summer School', 'amazon.com', 'Challenge', 'Learning → ML PPI', 'Unstop', ['2028', '2029'], '2028 / 2029', 'Free training + Applied Scientist / ML Intern PPI (~₹1.1L/mo)', true, 'Expected', 'Early Jun', 5, '4-weekend ML masterclass taught by Amazon Scientists; top performers receive ML intern interview invites.'],
  ['jun', 'Google', 'SWE Intern (Summer 2028)', 'google.com', 'Internship', 'Summer Intern', 'Google Careers', ['2029'], '2029', '~₹1.1L – ₹1.25L/mo (reported)', true, 'Expected', 'Mid-Jun (closes fast)', 15, 'Main Summer 2028 Software Engineering Internship portal — apply within the first 48 hours with referral.'],
  ['jun', 'Myntra', 'HackerRamp: WeForShe', 'myntra.com', 'Diversity', 'Women Hackathon', 'MyCareernet', ['2028', '2029'], '2028 / 2029 (Women)', 'Up to ₹5.25L prizes + PPI (~₹70k–₹80k/mo intern)', true, 'Expected', 'Jun – Jul', 15, 'Women’s fashion-tech hackathon with pre-placement interviews for Myntra internships & SDE roles.'],
  ['jun', 'Cisco', 'Code with Cisco', 'cisco.com', 'Challenge', 'Coding Challenge', 'Cisco / HackerRank', ['2028', '2029'], '2028 / 2029', '~₹90k–₹1L/mo intern · ~₹24–₹29 LPA FTE (reported)', true, 'Expected', 'June', 18, 'Competitive coding & networking challenge leading to Cisco India engineering roles.'],
  ['jun', 'Amazon', 'Amazon WoW (Women of the World)', 'amazon.com', 'Diversity', 'Diversity → Intern/FT', 'Amazon WoW', ['2028', '2029', '2030+'], '2028 – 2030 (Women)', 'Free → direct OA for ₹1.1L/mo intern / SDE-1', true, 'Expected', 'Jun – Jul', 10, 'Year-round mentorship network that sends direct OA links for 2M/6M SDE Internships and SDE-1 roles.'],
  ['jun', 'Expedia / MakeMyTrip', 'Summer Tech Interns', 'expediagroup.com', 'Internship', 'Summer Intern', 'Workday / Company Portals', ['2029'], '2029', '₹50k – ₹70k/mo (reported)', false, 'Expected', 'Jun – Jul', 20, 'Early summer internship openings for travel-tech software engineering teams in Gurgaon/Bengaluru.'],
  ['jun', 'Samsung R&D', 'SRIB / SRID Intern & FTE', 'samsung.com', 'Full-Time', 'Intern + FT', 'Campus / CoCubes / Portal', ['2028', '2029'], '2028 (FT) / 2029 (Intern)', '₹50k/mo intern · ₹16–₹21 LPA FTE (reported)', true, 'Expected', 'Jun – Aug', 22, '3-hour single-problem DSA coding test (graphs/backtracking/DP) without STL in some drives.'],
  ['jun', 'Oracle', 'Server Tech / OCI Early Drives', 'oracle.com', 'Full-Time', 'Intern + FT', 'Oracle Careers / Campus', ['2028', '2029'], '2028 (FT) / 2029 (Intern)', '₹50k/mo intern · ₹18–₹34 LPA FTE (reported)', true, 'Expected', 'Jun – Aug', 25, 'Cloud Infrastructure (OCI) and Server Technologies engineering campus & off-campus roles.'],

  // 6. JULY 2027
  ['jul', 'Goldman Sachs', 'New Analyst & Summer Analyst', 'goldmansachs.com', 'Full-Time', 'FT + Intern', 'GS Careers', ['2028', '2029'], '2028 (FT) / 2029 (Intern)', 'Intern ~₹75k–₹1L/mo · FT ₹23–₹25 LPA (reported)', true, 'Expected', 'Opens 1 Jul', 1, 'Main annual career portal launch for both New Analyst (2028 FTE) and Summer Analyst (2029 Intern).'],
  ['jul', 'Visa', 'Summer Internship Program (Internal Referral)', 'visa.com', 'Internship', 'Referral Intern', 'Visa Employee Referral → Workday', ['2029'], '2029 (Pre-Final)', '~₹80k – ₹1L/mo (reported)', true, 'Expected', 'Late Jul – Mid Aug', 25, 'Visa opens internal employee referrals just ahead of/alongside its public Aug Workday posting; referred candidates often get HackerRank OA links first.'],
  ['jul', 'Deutsche Bank', 'Graduate Programme & Internship', 'db.com', 'Full-Time', 'FT + Intern', 'DB Careers / Campus', ['2028', '2029'], '2028 (FT) / 2029 (Intern)', 'Intern ~₹75k/mo · FT ~₹19.6 LPA (reported)', true, 'Expected', 'Jul – Dec', 5, 'Technology Analyst graduate & summer intern roles in Pune and Bengaluru.'],
  ['jul', 'Atlassian', 'Campus & Off-Campus Recruiting', 'atlassian.com', 'Full-Time', 'Intern + FT', 'Atlassian / Lever / Campus', ['2028', '2029'], '2028 / 2029 (CGPA 6+)', 'Intern ~₹1.3L/mo · FT ₹60–₹80 LPA (reported)', true, 'Expected', 'Jul – Dec', 10, 'Focuses heavily on practical DSA, Code Design (LLD), and Atlassian Values interviews.'],
  ['jul', 'Salesforce', 'Summer Intern (AMTS) & FTE', 'salesforce.com', 'Internship', 'FT + Intern', 'Workday (Salesforce)', ['2028', '2029'], '2028 (FT) / 2029 (Intern)', 'Intern ~₹90k–₹1L/mo · FT ₹35–₹40 LPA (reported)', true, 'Expected', 'Late Jul', 22, 'Associate Member of Technical Staff (AMTS) roles across Hyderabad and Bengaluru.'],
  ['jul', 'UBS / Wells Fargo / Mastercard', 'Summer 2028 Tech Interns', 'mastercard.com', 'Internship', 'Summer Intern', 'Workday', ['2029'], '2029', '₹50k – ₹90k/mo (reported)', true, 'Expected', 'Jul – Aug', 15, 'Global banking & payments technology summer analyst portals open in July on Workday.'],
  ['jul', 'Accenture', 'Accenture Innovation Challenge', 'accenture.com', 'Challenge', 'Challenge → PPI', 'Unstop', ['2028', '2029'], '2028 / 2029', '₹3L / ₹2.25L / ₹1.5L + PPIs', false, 'Expected', 'Late Jul – Aug', 25, 'National tech & business innovation challenge offering cash prizes and fast-track interviews.'],
  ['jul', 'Juspay', 'Hiring Challenge (Main Placement Wave)', 'juspay.in', 'Challenge', 'Hiring Challenge', 'Unstop', ['2028'], '2028', '₹40k/mo intern → ₹21–₹27 LPA FTE', true, 'Expected', 'Jul – Sep', 15, 'Primary final-year placement wave via Unstop featuring graph/tree OA + Hackathon Part A & B.'],
  ['jul', 'TI / Qualcomm / Intel / Micron', 'Core & Semiconductor Placements', 'ti.com', 'Full-Time', 'Core & Semicon', 'Campus / Workday / Eightfold', ['2028', '2029'], '2028 (FT) / 2029 (Intern)', 'Intern ₹45k–₹70k/mo · FT ₹18–₹35 LPA (reported)', true, 'Expected', 'Jul – Sep', 15, 'Embedded, VLSI, analog, digital, and firmware placement drives kick off in July.'],
  ['jul', 'Tower Research / Graviton / Alphagrep', 'Quant & Low-Latency Systems', 'tower-research.com', 'Full-Time', 'Quant / Systems', 'Campus (Tier-1) / Direct', ['2028', '2029'], '2028 (FT) / 2029 (Intern)', 'Intern ₹2L–₹4L/mo · FT ₹45L–₹80L+ (reported)', true, 'Expected', 'Jul – Sep', 20, 'Top HFT firms hiring C++ core engineering and quantitative researcher talent.'],
  ['jul', 'Groww', 'SDE Intern (Wave 2)', 'groww.in', 'Internship', 'Internship', 'Groww / LinkedIn Referral', ['2028', '2029'], '2028 / 2029', '₹50k – ₹60k/mo (reported)', false, 'Expected', 'Jul', 15, 'Mid-year referral hiring wave for backend, Android/iOS, and web interns.'],
  ['jul', 'Linux Foundation', 'LFX Fall Term', 'linuxfoundation.org', 'Open Source', 'Open Source', 'LFX Mentorship', ['2027', '2028', '2029', '2030+'], 'Any Batch', '$3,000 (India tier)', true, 'Expected', 'Mid-Jul', 15, 'Fall open-source mentorship cohort across cloud-native and Linux Foundation projects.'],

  // 7. AUGUST 2027
  ['aug', 'Agoda', 'SWE Intern (Wave 2: Winter 6M / Early Summer)', 'agoda.com', 'Internship', 'Internship', 'Agoda Careers / LinkedIn', ['2028', '2029'], '2028 (6M Jan–Jun) / 2029', 'Gurgaon ~₹50k–₹80k/mo · Bangkok ~₹1L–₹1.4L/mo + relocation (reported)', true, 'Expected', 'Aug – Oct (Wave 2 of 2)', 10, 'Second annual Agoda internship wave targeting 6-month Jan–Jun interns and early Summer cohorts.'],
  ['aug', 'Visa', 'SWE Intern (Main Portal Window)', 'visa.com', 'Internship', 'Summer Intern', 'Workday (Visa)', ['2029'], '2029', '~₹80k – ₹1L/mo (reported)', true, 'Expected', '~20 Aug', 20, 'Public Workday application window for Visa Bengaluru SWE Summer Interns.'],
  ['aug', 'Google', 'Software Engineer, University Graduate', 'google.com', 'Full-Time', 'Full-Time FTE', 'Google Careers', ['2028'], '2028', '~₹35 – ₹55 LPA (reported)', true, 'Expected', 'Aug – Oct', 10, 'Off-campus University Graduate SWE (L3) hiring for graduating 2028 engineers.'],
  ['aug', 'Intuit', 'SWE Intern & SDE-1 FTE', 'intuit.com', 'Internship', 'Intern + FT', 'Intuit Careers', ['2028', '2029'], '2028 (FT) / 2029 (Intern)', 'Intern ~₹90k–₹1L/mo · FT ₹32–₹40 LPA (reported)', true, 'Expected', 'Early Aug', 5, 'Strong craft/DSA and product-building interviews for Bengaluru teams.'],
  ['aug', 'LinkedIn', 'SWE Intern', 'linkedin.com', 'Internship', 'Summer Intern', 'LinkedIn Careers', ['2029'], '2029', '~₹80k/mo (reported)', true, 'Expected', 'Aug', 12, 'General Summer SWE Internship portal for pre-final year students.'],
  ['aug', 'Barclays', 'Tech Summer Intern (BA3)', 'barclays.co.uk', 'Internship', 'Summer Intern', 'Barclays Careers', ['2029'], '2029', '~₹50k – ₹75k/mo (reported)', true, 'Expected', 'Aug', 10, 'Pune & Chennai technology centers summer internship program with high PPO rate.'],
  ['aug', 'Morgan Stanley', 'Tech Summer Analyst', 'morganstanley.com', 'Internship', 'Summer Intern', 'MS Careers', ['2029'], '2029', '~₹87k/mo (reported)', true, 'Expected', 'Deadline mid-Aug', 12, 'Bengaluru & Mumbai Technology Summer Analyst roles; strong CS fundamentals focus.'],
  ['aug', 'BNY', 'Summer Internship Program', 'bny.com', 'Internship', 'Summer Intern', 'BNY Careers', ['2029'], '2029', '~₹75k/mo (reported)', true, 'Expected', 'Late Aug', 22, 'Software development summer internship across Pune & Chennai hubs.'],
  ['aug', 'Adobe', 'University Hackathon / Product Intern', 'adobe.com', 'Challenge', 'Hackathon → PPI', 'Unstop / Workday', ['2029'], '2029', 'PPI Intern ₹1L–₹1.1L/mo (reported)', true, 'Expected', 'Closes ~Aug', 15, 'Adobe India hackathon & Product Intern hiring for Noida and Bengaluru campuses.'],
  ['aug', 'Atlassian', 'Women in Tech Internship', 'atlassian.com', 'Diversity', 'Diversity Intern', 'Atlassian Careers', ['2029'], '2029 (Women, CGPA 7+)', '~₹1.3L/mo (reported)', true, 'Expected', 'Late Aug – Mid Sep', 25, 'Dedicated women-in-engineering summer internship channel with direct HackerRank OA.'],
  ['aug', 'D. E. Shaw', 'Ascend Educare Fellowship', 'deshawindia.com', 'Diversity', 'Diversity Program', 'deshawindia.com', ['2029', '2030+'], '2029 / 2030 (Women)', '₹50,000 stipend', false, 'Expected', 'Aug – Nov', 15, 'Mentorship & coding fellowship for 2nd/3rd-year women engineers in India.'],
  ['aug', 'Meesho', 'DICE Challenge', 'meesho.com', 'Challenge', 'Challenge → PPI', 'Unstop', ['2028', '2029'], 'Partner Colleges', '₹2L + PPIs', false, 'Expected', 'Late Aug – Sep', 25, 'Product & engineering case/coding challenge by Meesho.'],
  ['aug', 'Tata Group', 'Tata Imagination Challenge', 'tata.com', 'Challenge', 'Challenge → PPI', 'Unstop', ['2027', '2028', '2029', '2030+'], 'All UG / PG', '₹20L pool + TAS PPIs', false, 'Expected', 'Aug – Sep', 18, 'Flagship Tata idea challenge open to all college students across India.'],
  ['aug', 'Govt of India (MoE)', 'Smart India Hackathon (SIH)', 'sih.gov.in', 'Challenge', 'Govt Hackathon', 'sih.gov.in (via College)', ['2027', '2028', '2029', '2030+'], 'Any UG / PG', '₹1L – ₹1.5L per problem statement', false, 'Expected', 'Aug – Sep (Finale Dec)', 20, 'World’s biggest open innovation hackathon nominated via college SPOCs.'],
  ['aug', 'Cognizant', 'GenC / GenC Pro / GenC Next', 'cognizant.com', 'Full-Time', 'Full-Time', 'Superset', ['2028'], '2028', '₹4 / ₹5.4 / ₹6.75 LPA', false, 'Expected', 'Aug – Sep', 15, 'Primary campus & off-campus hiring wave via Superset across three skill tracks.'],
  ['aug', 'Hexaware', 'Graduate Engineer Trainee (GET / PGET)', 'hexaware.com', 'Full-Time', 'Full-Time', 'Superset', ['2028'], '2028', '₹4 LPA (GET) · ₹6 LPA (PGET)', false, 'Expected', 'Aug – Sep', 20, 'Fresher graduate hiring drive hosted on Superset.'],
  ['aug', 'Swiggy / PhonePe / Razorpay / Sprinklr', 'Product Tech Peak Placement Wave', 'razorpay.com', 'Full-Time', 'Intern + FT', 'Campus / Greenhouse / Lever', ['2028', '2029'], '2028 (FT) / 2029 (Intern)', 'Intern ₹60k–₹1.5L/mo · FT ₹20–₹50+ LPA (reported)', true, 'Expected', 'Aug – Oct', 15, 'Peak campus and referral hiring across India’s top product unicorns and SaaS leaders.'],
  ['aug', 'Arista / Palo Alto / NetApp', 'Networking & Cloud Systems Wave', 'arista.com', 'Full-Time', 'Intern + FT', 'Campus / SmartRecruiters', ['2028', '2029'], '2028 (FT) / 2029 (Intern)', 'Intern ₹50k–₹80k/mo · FT ₹20–₹35 LPA (reported)', true, 'Expected', 'Aug – Oct', 18, 'Systems programming, OS/CN, and cloud security roles across Bengaluru & Pune.'],

  // 8. SEPTEMBER 2027
  ['sep', 'Microsoft', 'SWE Intern & SDE-1 FTE', 'microsoft.com', 'Internship', 'Intern + FT', 'Microsoft Careers', ['2028', '2029'], '2028 (FT) / 2029 (Intern)', 'Intern ~₹1.25L/mo · FT ₹45–₹51 LPA (reported)', true, 'Expected', 'Mid-Sep', 15, 'Public careers portal wave for Summer SWE Intern (2029) and University Grad SWE (2028).'],
  ['sep', 'Citi', 'Technology Summer Analyst', 'citigroup.com', 'Internship', 'Summer Intern', 'Workday (Citi)', ['2029'], '2029', '~₹70k – ₹75k/mo (reported)', true, 'Expected', 'Sep – Oct', 10, 'Technology summer internship in Pune, Chennai & Mumbai with PPO conversion.'],
  ['sep', 'HSBC', 'Technology Internship', 'hsbc.com', 'Internship', 'Summer Intern', 'HSBC Careers', ['2029'], '2029', '~₹50k/mo (reported)', false, 'Expected', 'Sep', 12, 'Software engineering & analytics internship across Pune and Hyderabad hubs.'],
  ['sep', 'Bank of America / Standard Chartered', 'Global Tech Summer Interns', 'bankofamerica.com', 'Internship', 'Summer Intern', 'Company Portals', ['2029'], '2029', '₹45k – ₹65k/mo (reported)', false, 'Expected', 'Sep – Oct', 15, 'Global banking technology internships in Hyderabad, Mumbai, Chennai & Bengaluru.'],
  ['sep', 'Uber', 'Uber HackTag', 'uber.com', 'Challenge', 'Hackathon → PPI', 'Unstop / Uber', ['2028', '2029'], '2028 / 2029', 'Prizes + PPI (~₹1.6L/mo intern / ~₹60 LPA FT)', true, 'Expected', 'Closes mid-Sep', 12, 'Uber India’s flagship coding & engineering hackathon leading directly to PPIs.'],
  ['sep', 'Virtusa', 'NeuralHack', 'virtusa.com', 'Challenge', 'Hiring Challenge', 'iamneo', ['2028'], '2028', '₹5 LPA / ₹6.5 LPA', false, 'Expected', 'Sep – Oct', 15, 'Full-stack and coding hackathon converting finalists to Virtusa full-time offers.'],
  ['sep', 'LTIMindtree / L&T', 'Graduate Engineer Trainee (GET)', 'ltimindtree.com', 'Full-Time', 'Full-Time', 'SHL / Campus', ['2028'], '2028', 'LTIMindtree ₹4.05 LPA · L&T ~₹6–₹6.5 LPA', false, 'Expected', 'Sep – Oct', 18, 'Large-scale engineering graduate drives across IT & core engineering branches.'],
  ['sep', 'JPMorgan Chase', 'CFG Hackathon (Hyderabad / BLR)', 'jpmorganchase.com', 'Challenge', 'Hackathon Finale', 'JPMC', ['2029'], '2029', 'PPI for Summer Analyst (~₹75k–₹85k/mo)', true, 'Expected', 'Sep', 20, '24-hour social-good hackathon where shortlisted Code for Good teams earn Summer Intern offers.'],
  ['sep', 'TCS', 'CodeVita Season 15 Registration', 'tcs.com', 'Challenge', 'Coding Contest', 'codevita.tcsapps.com', ['2028', '2029', '2030+'], '2028 – 2031', '$20k pool + direct Ninja/Digital/Prime interviews', false, 'Expected', 'Sep – Oct', 15, 'Registration opens for the next global season of TCS CodeVita.'],
  ['sep', 'Rippling / Stripe / Databricks / Confluent', 'Global High-Growth Tech Hiring', 'rippling.com', 'Full-Time', 'Intern + FT', 'Greenhouse / Ashby / Lever', ['2028', '2029'], '2028 (FT) / 2029 (Intern)', 'Intern ₹1L–₹1.5L/mo · FT ₹35–₹60+ LPA (reported)', true, 'Expected', 'Sep – Nov', 18, 'High-bar practical coding & system-building loops for Bengaluru engineering centers.'],
  ['sep', 'Groww', 'SDE Intern (Wave 3)', 'groww.in', 'Internship', 'Internship', 'Groww / LinkedIn Referral', ['2028', '2029'], '2028 / 2029', '₹50k – ₹60k/mo (reported)', false, 'Expected', 'Sep', 15, 'Autumn referral hiring wave for upcoming 6-month and summer SWE interns.'],

  // 9. OCTOBER 2027
  ['oct', 'Sigmoid', 'Off-Campus Hiring (SDE + DE Intern, 6M Jan–Jun)', 'sigmoid.com', 'Internship', '6M Intern → FTE', 'Sigmoid Careers / Unstop / LinkedIn', ['2028'], '2028 (6M Jan–Jun Cohort)', '₹75k/mo stipend → 25+ LPA CTC', true, 'Expected', 'Oct – Nov', 10, 'High-paying 6-month Jan–June SDE + Data Engineering internship with strong PPO converting to 25+ LPA CTC.'],
  ['oct', 'Walmart', 'Walmart Sparkplug', 'walmart.com', 'Challenge', 'Internship Challenge', 'Unstop', ['2029'], '2029 (CGPA 7+)', '₹1L/mo (B.Tech) · ₹1.1L/mo (Master’s)', true, 'Expected', 'Oct – Nov', 15, 'Dedicated pre-final year coding challenge on Unstop for Walmart Global Tech summer internships.'],
  ['oct', 'Reliance Industries', 'Reliance GET', 'ril.com', 'Full-Time', 'Full-Time', 'Unstop', ['2028'], '2028', '₹7.5 LPA · ₹9 LPA (IITs)', false, 'Expected', 'Oct (Tests Nov)', 12, 'Graduate Engineer Trainee drive across Jio, Retail Tech, and New Energy divisions.'],
  ['oct', 'CRED', 'CRED x CodeChef Starters', 'cred.club', 'Challenge', 'Contest → Intern', 'CodeChef', ['2028'], '2028', '₹60k – ₹1L/mo (reported)', true, 'Expected', 'Oct', 15, 'Competitive programming hiring contest for backend, mobile & frontend internships at CRED.'],
  ['oct', 'Naukri Campus', 'Young Turks', 'naukri.com', 'Challenge', 'Skill Contest', 'Naukri Campus', ['2026', '2027', '2028', '2029', '2030+'], '2026 – 2030', '₹20L prize pool + recruiter spotlight', false, 'Expected', 'Oct', 10, 'India’s largest college aptitude & coding skill contest with corporate hiring visibility.'],
  ['oct', 'Media.net', 'SDE (Campus / Off-Campus OA)', 'media.net', 'Full-Time', 'Intern + FT', 'Campus / Direct', ['2028'], '2028', 'Intern ₹1L/mo · FT ₹23–₹38 LPA (reported)', true, 'Expected', 'Oct', 18, 'Ad-tech engineering hiring known for tough CP/DP online assessments.'],
  ['oct', 'ZS Associates', 'Campus Beats (DAA / BTSA)', 'zs.com', 'Challenge', 'Case / Tech → FT', 'Unstop / Superset', ['2028'], '2028', '₹13.6 – ₹14.21 LPA', false, 'Expected', 'Oct – Nov', 14, 'Analytics, SQL, and consulting tech drive hiring Decision Analytics & Business Tech Analysts.'],
  ['oct', 'JSW Group', 'JSW GET', 'jsw.in', 'Full-Time', 'Full-Time', 'POD AI', ['2028'], '2028', '~₹8 LPA (reported)', false, 'Expected', 'Oct', 20, 'Graduate Engineer Trainee program across digital & core engineering teams.'],
  ['oct', 'Deloitte USI', 'National Level Assessment (NLA)', 'deloitte.com', 'Full-Time', 'Full-Time', 'HirePro / Superset', ['2028'], '2028', '₹4.5 – ₹7.6 LPA (Analyst)', false, 'Expected', 'Oct – Nov', 15, 'Pan-India off-campus Analyst & Associate Analyst drive hosted on HirePro.'],
  ['oct', 'Cashfree / BharatPe / Paytm / Zomato', '6-Month Jan–Jun Engineering Interns', 'cashfree.com', 'Internship', '6-Month Intern', 'Lever / Greenhouse / LinkedIn', ['2028'], '2028', '₹40k – ₹80k/mo (reported)', true, 'Expected', 'Oct – Nov', 15, 'Peak window when Indian consumer & fintech startups hire final-year students for Jan–Jun 6M internships.'],
  ['oct', 'Commvault / Druva / Zscaler', '6-Month Jan–Jun Systems Interns', 'commvault.com', 'Internship', '6-Month Intern', 'Company Portals / LinkedIn', ['2028'], '2028', '₹40k – ₹75k/mo (reported)', true, 'Expected', 'Oct – Nov', 20, '6-month C++/Java/Go systems & cloud backup/security internships with PPO pathways.'],

  // 10. NOVEMBER - DECEMBER 2027
  ['nov-dec', 'PayPal', 'SWE / Data Science Intern', 'paypal.com', 'Internship', 'Summer Intern', 'Workday (PayPal)', ['2029'], '2029', '~₹1L/mo (reported)', true, 'Expected', 'Early Nov', 5, 'Bengaluru & Chennai summer internship openings for pre-final year students.'],
  ['nov-dec', 'Zepto', 'Zepto Accelerate', 'zeptonow.com', 'Internship', '6M Intern → PPO', 'Campus (IITs / Top Tier)', ['2028'], '2028', '₹1.5L/mo · PPO ~₹26 LPA (reported)', true, 'Expected', 'Nov', 10, 'High-velocity 6-month engineering internship converting directly to SDE-1.'],
  ['nov-dec', 'Fractal Analytics', 'Fractal Imagineer', 'fractal.ai', 'Full-Time', 'Full-Time', 'Workday (Fractal)', ['2028'], '2028', '~₹7.5 – ₹9 LPA (reported)', false, 'Expected', 'Closes ~Nov', 15, 'AI, Data Science, and Analytics graduate hiring program.'],
  ['nov-dec', 'Cognizant', 'GenC (2nd Off-Campus Window)', 'cognizant.com', 'Full-Time', 'Full-Time', 'Superset', ['2028'], '2028', '₹4 – ₹6.75 LPA', false, 'Expected', 'Closes late Nov', 20, 'Second Superset hiring window for GenC, GenC Pro, and GenC Next.'],
  ['nov-dec', 'Infosys / Tata', 'HackWithInfy & Tata Imagination Finales', 'infosys.com', 'Challenge', 'Grand Finales', 'Infosys / Unstop', ['2028'], '2028', 'SP ₹10–₹21 LPA / ₹20L Pool', true, 'Expected', 'Nov', 15, 'National finale weeks for major pan-India campus hiring contests.'],
  ['nov-dec', 'Mahindra', 'Mahindra GET', 'mahindra.com', 'Full-Time', 'Full-Time', 'HirePro', ['2028'], '2028', '~₹8 LPA (reported)', false, 'Expected', 'Dec', 5, 'Graduate Engineer Trainee drive across Auto, Tech & Digital divisions.'],
  ['nov-dec', 'Capgemini', 'Capgemini Exceller (Analyst / Sr. Analyst)', 'capgemini.com', 'Full-Time', 'Full-Time', 'Superset', ['2028'], '2028', '₹4.25 / ₹5.75 / ₹7.5 LPA', false, 'Expected', 'Deadline late Dec', 15, 'Multi-tier engineering assessment (Pseudo-code, Coding, Game-based aptitude) on Superset.'],
  ['nov-dec', 'Amazon', '6-Month SDE-I Intern (Next Cycle)', 'amazon.com', 'Internship', '6-Month Intern', 'amazon.jobs', ['2029'], '2029', '~₹1.1L/mo (reported)', true, 'Expected', 'Mid-Dec', 14, 'Next annual 6-month SDE internship cycle opens for the upcoming graduating cohort.'],
  ['nov-dec', 'Flipkart / Google / LinkedIn', 'Next-Cycle Diversity & 2nd-Yr Launch', 'flipkart.com', 'Diversity', 'Diversity / 2nd Yr', 'MyCareernet / Careers', ['2029', '2030+'], '2029 / 2030', '₹80k – ₹1.25L/mo intern routes (reported)', true, 'Expected', 'Dec', 15, 'Next year’s Girls Wanna Code, Google Associate Dev Intern (STEP), and CoachIn open in December.'],

  // 11. ROLLING / PLACEMENT-CELL MASS & MID-TIER RECRUITERS
  ['rolling', 'Wipro', 'Elite NTH & Turbo', 'wipro.com', 'Full-Time', 'Full-Time', 'Superset', ['2027', '2028'], '2027 / 2028', 'Elite ₹3.5 LPA · Turbo ₹5.5 LPA', false, 'Expected', 'Rolling (Placement Cell / Superset)', 1, 'Periodic national fresher hiring windows via Superset & college placement cells.'],
  ['rolling', 'Accenture', 'ASE & Advanced ASE', 'accenture.com', 'Full-Time', 'Full-Time', 'Accenture Portal', ['2027', '2028'], '2027 / 2028', 'ASE ~₹4.5 LPA · Advanced ASE ~₹6.5 LPA', false, 'Expected', 'Rolling', 1, 'Cognitive, technical & coding assessment drives running multiple times a year.'],
  ['rolling', 'Tech Mahindra', 'Graduate Engineer / SuperCoder', 'techmahindra.com', 'Full-Time', 'Full-Time', 'Superset / Portal', ['2027', '2028'], '2027 / 2028', '₹3.25 LPA · SuperCoder ₹5.5 LPA', false, 'Expected', 'Rolling', 1, 'Standard graduate & SuperCoder coding upgrade tracks.'],
  ['rolling', 'IBM', 'Associate System Engineer (Rolling)', 'ibm.com', 'Full-Time', 'Full-Time', 'IBM Careers', ['2027', '2028'], '2027 / 2028', '₹4.5 LPA', false, 'Expected', 'Rolling', 1, 'Year-round off-campus fresher hiring cycles for ASE roles across India.'],
  ['rolling', 'Deloitte USI', 'Cyber Gurukul & Campus Analyst', 'deloitte.com', 'Full-Time', 'Full-Time', 'HirePro', ['2027', '2028'], '2027 / 2028', '₹4 – ₹7.6 LPA', false, 'Expected', 'Rolling', 1, 'Cybersecurity and consulting tech graduate programs via HirePro.'],
  ['rolling', 'Mphasis', 'Software Intern → FTE', 'mphasis.com', 'Full-Time', 'Intern → FT', 'Superset / Campus', ['2027', '2028'], '2027 / 2028', '₹15k/mo intern → ₹4 LPA FTE', false, 'Expected', 'Rolling', 1, 'Internship-to-FTE fresher engineering drives through Superset and partner colleges.'],
  ['rolling', 'Zensar', 'Tech Intern → PPO', 'zensar.com', 'Full-Time', 'Intern → PPO', 'Campus / Portal', ['2027', '2028'], '2027 / 2028', 'Intern → ~₹6–₹10 LPA PPO (reported)', false, 'Expected', 'Rolling', 1, 'Software engineering internships with performance-based PPO conversion.'],
  ['rolling', 'Freshworks', 'SWE Intern (Rolling)', 'freshworks.com', 'Internship', 'Internship', 'SmartRecruiters / Campus', ['2028', '2029'], '2028 / 2029', '₹40k – ₹60k/mo (reported)', false, 'Expected', 'Rolling', 1, 'SaaS backend/frontend internships in Chennai & Bengaluru posted on SmartRecruiters.'],
  ['rolling', 'TCS', 'Digital / Prime Off-Campus Drives', 'tcs.com', 'Full-Time', 'Full-Time', 'TCS NextStep', ['2027', '2028'], '2027 / 2028', 'Digital ₹7.1–₹7.3 LPA · Prime ₹9.1–₹9.3 LPA', false, 'Expected', 'Rolling', 1, 'Periodic off-campus upgrade & direct hiring drives via TCS NextStep.']
];

const CALENDAR_SEED_EVENTS = RAW_ROWS.map((row, idx) => {
  const [
    monthKey,
    company,
    program,
    domain,
    track,
    typeLabel,
    platform,
    batches,
    batchLabel,
    stipend,
    highPay,
    status,
    dateLabel,
    gcalDay,
    notes
  ] = row;
  const meta = MONTH_META[monthKey] || MONTH_META.rolling;
  const baseSlug = toSlug(`${company}-${program}-${monthKey}`);
  return {
    serial: idx + 1,
    company,
    program,
    slug: `${baseSlug}-${idx + 1}`,
    domain,
    logoUrl: faviconFor(domain),
    monthKey,
    monthOrder: meta.order,
    track,
    typeLabel,
    platform,
    batches,
    batchLabel,
    stipend,
    highPay: Boolean(highPay),
    status,
    dateLabel,
    gcalMonth: meta.gcalMonth,
    gcalDay: Number(gcalDay) || 1,
    applyUrl: '',
    notes: notes || '',
    order: idx + 1
  };
});

module.exports = {
  MONTH_META,
  CALENDAR_SEED_EVENTS
};
