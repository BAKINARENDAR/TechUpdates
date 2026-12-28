require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const pdfParse = require('pdf-parse');
const PrepCategory = require('../models/PrepCategory');
const PrepItem = require('../models/PrepItem');
const { resolveCompanyFavicon } = require('../utils/companyLogo');

const PAGE_MARKER = '<<<TU_APT_PAGE>>>';

const COMPANIES = [
  { num: 1, name: 'TCS', slug: 'tcs-aptitude-questions', expected: 130, url: 'https://www.tcs.com' },
  { num: 2, name: 'Infosys', slug: 'infosys-aptitude-questions', expected: 104, url: 'https://www.infosys.com' },
  { num: 3, name: 'Wipro', slug: 'wipro-aptitude-questions', expected: 117, url: 'https://www.wipro.com' },
  { num: 4, name: 'Accenture', slug: 'accenture-aptitude-questions', expected: 108, url: 'https://www.accenture.com' },
  { num: 5, name: 'Cognizant', slug: 'cognizant-aptitude-questions', expected: 92, url: 'https://www.cognizant.com' },
  { num: 6, name: 'Capgemini', slug: 'capgemini-aptitude-questions', expected: 86, url: 'https://www.capgemini.com' },
  { num: 7, name: 'HCLTech', slug: 'hcltech-aptitude-questions', expected: 97, url: 'https://www.hcltech.com' },
  { num: 8, name: 'Tech Mahindra', slug: 'tech-mahindra-aptitude-questions', expected: 85, url: 'https://www.techmahindra.com' },
  { num: 9, name: 'Deloitte', slug: 'deloitte-aptitude-questions', expected: 119, url: 'https://www.deloitte.com' },
  { num: 10, name: 'IBM', slug: 'ibm-aptitude-questions', expected: 108, url: 'https://www.ibm.com' },
  { num: 11, name: 'LTIMindtree', slug: 'ltimindtree-aptitude-questions', expected: 155, url: 'https://www.ltimindtree.com' },
  { num: 12, name: 'Zoho', slug: 'zoho-aptitude-questions', expected: 117, url: 'https://www.zoho.com' }
];

const COMPANY_BY_NUM = new Map(COMPANIES.map((c) => [c.num, c]));
const COMPANY_NAME_PATTERN = COMPANIES.map((c) => c.name.replace(/\s+/g, '\\s+')).join('|');
const CHAPTER_HEADING_RX = new RegExp(`^(\\d{1,2})\\.\\s+(${COMPANY_NAME_PATTERN})$`, 'i');

const cleanText = (str) =>
  String(str || '')
    .replace(/\u00a0/g, ' ')
    .replace(/\uFFFD/g, '-')
    .replace(/ﬁ/g, 'fi')
    .replace(/ﬂ/g, 'fl')
    .replace(/[ \t]+/g, ' ')
    .trim();

// Coordinate-aware page renderer: sorts text items top-to-bottom (y desc) then left-to-right (x asc)
// This reunites separate option labels (A., B., C., D.) and step numbers (1., 2., 3.) with their lines
const renderPageWithCoords = async (pageData) => {
  const content = await pageData.getTextContent({
    normalizeWhitespace: false,
    disableCombineTextItems: false
  });

  const rows = [];
  for (const item of content.items || []) {
    const rawStr = String(item.str || '').replace(/\u00a0/g, ' ');
    if (!rawStr.trim()) continue;
    const t = item.transform || [1, 0, 0, 1, 0, 0];
    const x = Number(t[4]) || 0;
    const y = Number(t[5]) || 0;
    const w = Number(item.width) || rawStr.length * 4.5;

    let row = rows.find((r) => Math.abs(r.y - y) <= 3.2);
    if (!row) {
      row = { y, items: [] };
      rows.push(row);
    }
    row.items.push({ x, w, str: rawStr });
  }

  rows.sort((a, b) => b.y - a.y);

  const outLines = [];
  for (const row of rows) {
    row.items.sort((a, b) => a.x - b.x);
    const minX = Math.round(row.items[0].x);
    let text = '';
    let prev = null;

    for (const cur of row.items) {
      if (!prev) {
        text = cur.str;
      } else {
        const gap = cur.x - (prev.x + prev.w);
        if (gap > 16) {
          text += '\t' + cur.str.trimStart();
        } else if (gap > 1.2 && !text.endsWith(' ') && !cur.str.startsWith(' ')) {
          text += ' ' + cur.str;
        } else {
          text += cur.str;
        }
      }
      prev = cur;
    }

    const normalized = text
      .replace(/\uFFFD/g, '-')
      .replace(/ﬁ/g, 'fi')
      .replace(/ﬂ/g, 'fl')
      .replace(/[ ]{2,}/g, ' ')
      .trim();

    if (normalized) {
      outLines.push(`${minX}@@${normalized}`);
    }
  }

  return outLines.join('\n') + `\n${PAGE_MARKER}\n`;
};

const isHeaderOrFooterLine = (plain) => {
  if (!plain) return true;
  if (/^TU$/i.test(plain)) return true;
  if (/^Tech\s*Updates$/i.test(plain)) return true;
  if (/^TU\s+Tech\s*Updates$/i.test(plain)) return true;
  if (/^techupdates\s*\|\s*Aptitude Guide(?:\s+Page\s+\d+)?$/i.test(plain)) return true;
  if (/^Page\s+\d+$/i.test(plain)) return true;
  if (/^techupdates\s*[·.]\s*.+$/i.test(plain)) return true;
  if (/^Questions reported from .+ tests$/i.test(plain)) return true;
  return false;
};

const isCodeLine = (text, inCodeSection) => {
  const t = text.trim();
  if (!t) return false;
  if (/^(?:#include|int\s+main|void\s+\w+|int\s+\w+\s*[=,(]|char\s+\w+|float\s+\w+|double\s+\w+|static\s+|printf\s*\(|scanf\s*\(|cout\s*<<|return\b|Integer\s+\w+|Function\s+\w+|Set\s+|Read\s+|Input\s+|Print\b|Display\b|write\s+\w+|End\s+(?:While|If|For|Function)|Otherwise\b|for\s*\(|while\s*[\s(]|do$|if\s*[\s(]|else\b|elseif\b|switch\s*\()/i.test(t)) {
    return true;
  }
  if (/^[{}];?$/.test(t) || /;\s*$/.test(t)) return true;
  if (/^\d+\s+(?:Read|While|If|For|Set|Print|i\s*=|j\s*=)/i.test(t)) return true;
  if (inCodeSection) {
    if (/^[a-zA-Z_]\w*\s*(?:\[[^\]]*\])?\s*(?:=|\+=|-=|\*=|\/=|\+\+|--)\s*/.test(t) && !/[.?]$/.test(t)) {
      return true;
    }
    if (/^(?:fun\w*|func|work|doSomething|Calculate|Sample|mul)\s*\(/i.test(t) && !/\?$/.test(t)) {
      return true;
    }
    if (/\b(?:EQUAlS|NOT EQUALS|mod|AND|OR)\b/.test(t) && !/\?$/.test(t)) {
      return true;
    }
  }
  return false;
};

const detectCodeLang = (code) => {
  if (/#include|printf\s*\(|scanf\s*\(|sizeof\s*\(|int\s+main\s*\(|static\s+int\b/.test(code)) {
    return /int\s*&|cout\s*<</.test(code) ? 'cpp' : 'c';
  }
  if (/[{};]/.test(code) && /\bint\s+\w+/.test(code)) return 'c';
  return 'pseudocode';
};

const splitPromptAndCode = (rawEntries, sectionName, topicName) => {
  const inCodeSection = /pseudo\s*code|c\s*output|coding|code/i.test(`${sectionName} ${topicName}`);

  let firstCodeIdx = -1;
  let lastCodeIdx = -1;

  for (let i = 0; i < rawEntries.length; i++) {
    if (isCodeLine(rawEntries[i].plain, inCodeSection)) {
      if (firstCodeIdx === -1) firstCodeIdx = i;
      lastCodeIdx = i;
    }
  }

  // Only treat as a code block if it has >= 2 code lines (or 1 explicit C/function signature line)
  const codeSpan = firstCodeIdx !== -1 ? rawEntries.slice(firstCodeIdx, lastCodeIdx + 1) : [];
  const hasRealCode =
    codeSpan.length >= 2 ||
    (codeSpan.length === 1 && /(?:#include|int\s+main|printf\s*\(|Function\s+\w+)/i.test(codeSpan[0].plain));

  if (!hasRealCode) {
    return {
      question: rawEntries.map((e) => e.plain).join(' ').replace(/\s+/g, ' ').trim(),
      code: '',
      codeLang: ''
    };
  }

  const before = rawEntries.slice(0, firstCodeIdx).map((e) => e.plain).join(' ').replace(/\s+/g, ' ').trim();
  const after = rawEntries.slice(lastCodeIdx + 1).map((e) => e.plain).join(' ').replace(/\s+/g, ' ').trim();
  const minCodeX = Math.min(...codeSpan.map((e) => e.x));

  const codeText = codeSpan
    .map((e) => {
      const indentSpaces = Math.max(0, Math.round((e.x - minCodeX) / 4.5));
      const pad = ' '.repeat(Math.min(indentSpaces, 16));
      return pad + e.plain;
    })
    .join('\n')
    .trim();

  const question = [before, after].filter(Boolean).join('\n').trim();
  return {
    question,
    code: codeText,
    codeLang: detectCodeLang(codeText)
  };
};

const parseTestPattern = (patternLines) => {
  const rows = [];
  const notes = [];
  let inTable = false;
  let currentRow = null;

  for (const entry of patternLines) {
    const raw = entry.raw;
    const plain = entry.plain;
    if (!plain) continue;

    if (/^Test\s+pattern$/i.test(plain)) {
      inTable = true;
      continue;
    }
    if (/^Section\b.*\bQuestions\b.*\bTime\b/i.test(plain)) {
      inTable = true;
      continue;
    }
    if (/^[•\-]\s*/.test(plain) && !raw.includes('\t')) {
      inTable = false;
      const noteTxt = plain.replace(/^[•\-]\s*/, '').trim();
      if (noteTxt) notes.push(noteTxt);
      continue;
    }
    if (/^(?:Total test time|No negative|About \d+|Reported \d+|Current drives|The aptitude|The Communication|Pseudo Code is|Some drives|Numerical questions|Verbal includes|Sectional cut-offs|SP and DSE|The separate)/i.test(plain)) {
      inTable = false;
      notes.push(plain.replace(/^[•\-]\s*/, '').trim());
      continue;
    }

    if (inTable) {
      const cols = raw.split('\t').map((c) => cleanText(c)).filter(Boolean);
      if (cols.length >= 3) {
        if (currentRow) rows.push(currentRow);
        currentRow = {
          section: cols[0] || '',
          questions: cols[1] || '',
          time: cols[2] || '',
          notes: cols.slice(3).join(' ') || ''
        };
      } else if (cols.length === 2 && !currentRow) {
        currentRow = { section: cols[0], questions: '', time: '', notes: cols[1] };
      } else if (cols.length === 2 && currentRow) {
        if (/^(?:min|mins|minutes|\(shared\))$/i.test(cols[0])) {
          currentRow.time = `${currentRow.time} ${cols[0]}`.trim();
          currentRow.notes = `${currentRow.notes} ${cols[1]}`.trim();
        } else if (/^Older pattern/i.test(cols[0])) {
          rows.push(currentRow);
          currentRow = { section: cols[0], questions: '—', time: '—', notes: cols[1] };
        } else {
          currentRow.section = `${currentRow.section} ${cols[0]}`.trim();
          currentRow.notes = `${currentRow.notes} ${cols[1]}`.trim();
        }
      } else if (cols.length === 1 && currentRow) {
        if (/^(?:min|mins|minutes|\(shared\))$/i.test(cols[0])) {
          currentRow.time = `${currentRow.time} ${cols[0]}`.trim();
        } else if (entry.x < 110) {
          currentRow.section = `${currentRow.section} ${cols[0]}`.trim();
        } else {
          currentRow.notes = `${currentRow.notes} ${cols[0]}`.trim();
        }
      }
    }
  }

  if (currentRow) rows.push(currentRow);
  return { rows, notes };
};

const parseCompanyChapter = (companyMeta, chapterEntries) => {
  let examSubtitle = '';
  const patternEntries = [];
  const questionStream = [];

  // Split chapter into: header/test-pattern -> topic map (skip) -> actual questions starting at "<num>.1 ..."
  let phase = 'header';
  const firstSectionRx = new RegExp(`^${companyMeta.num}\\.1\\s+`);

  for (let i = 0; i < chapterEntries.length; i++) {
    const e = chapterEntries[i];
    const p = e.plain;

    if (phase === 'header') {
      if (/^Topic map\s*:/i.test(p)) {
        phase = 'topicmap';
        continue;
      }
      if (firstSectionRx.test(p)) {
        phase = 'questions';
        questionStream.push(e);
        continue;
      }
      if (!examSubtitle && /solved questions in this guide|pattern as of/i.test(p)) {
        examSubtitle = p;
        // Handle wrapped subtitle line
        if (i + 1 < chapterEntries.length && !/^Test\s+pattern$/i.test(chapterEntries[i + 1].plain)) {
          const nxt = chapterEntries[i + 1].plain;
          if (/solved questions in this guide|this guide$/i.test(nxt)) {
            examSubtitle = `${examSubtitle} ${nxt}`.trim();
            i += 1;
          }
        }
        continue;
      }
      patternEntries.push(e);
      continue;
    }

    if (phase === 'topicmap') {
      if (firstSectionRx.test(p)) {
        phase = 'questions';
        questionStream.push(e);
      }
      continue;
    }

    questionStream.push(e);
  }

  const testPattern = parseTestPattern(patternEntries);

  // Now parse sections, topics, and Q1..Qn from questionStream
  const sectionRx = new RegExp(`^${companyMeta.num}\\.(\\d{1,2})\\s+(.+)$`);
  const topicRx = /^([A-Za-z][A-Za-z0-9\s:&/\-()]+?)\s+(\d+)\s+questions?$/i;

  let currentSection = 'General Aptitude';
  let currentTopic = 'General';
  const questions = [];
  let curQ = null;
  let qPhase = 'idle'; // 'prompt' | 'options' | 'answer' | 'steps' | 'concept'

  const flushQuestion = () => {
    if (!curQ) return;
    const { question, code, codeLang } = splitPromptAndCode(
      curQ.promptLines,
      curQ.section,
      curQ.topic
    );

    const answerRaw = curQ.answerLines.join(' ').replace(/\s+/g, ' ').trim();
    const ansMatch = answerRaw.match(/^([A-E])\.\s*(.+)$/);
    const answerKey = ansMatch ? ansMatch[1].toUpperCase() : '';
    const answerText = ansMatch ? ansMatch[2].trim() : answerRaw;

    const options = curQ.options.map((o) => ({
      key: o.key,
      text: o.lines.join(' ').replace(/\s+/g, ' ').trim()
    }));

    const steps = curQ.steps
      .map((s) => s.join(' ').replace(/\s+/g, ' ').trim())
      .filter(Boolean);

    const concept = curQ.conceptLines.join(' ').replace(/\s+/g, ' ').trim();

    questions.push({
      qid: `${companyMeta.slug}-q${curQ.num}`,
      number: curQ.num,
      section: curQ.section,
      topic: curQ.topic,
      question,
      code,
      codeLang,
      options,
      answerKey,
      answerText,
      answerRaw,
      steps,
      concept
    });
    curQ = null;
    qPhase = 'idle';
  };

  const lookaheadHasQuestion = (startIdx) => {
    for (let j = startIdx + 1; j < Math.min(startIdx + 4, questionStream.length); j++) {
      if (/^Q\d{1,3}$/.test(questionStream[j].plain)) return true;
    }
    return false;
  };

  for (let i = 0; i < questionStream.length; i++) {
    const e = questionStream[i];
    const p = e.plain;
    if (!p) continue;

    // 1. Section heading: e.g. "1.1 Numerical Ability 73 questions"
    const secMatch = p.match(sectionRx);
    if (secMatch && qPhase !== 'prompt' && qPhase !== 'options') {
      flushQuestion();
      let secTitle = secMatch[2].replace(/\s+\d+\s+questions?$/i, '').trim();
      // Handle wrapped "10\nquestions"
      if (/\s+\d+$/.test(secTitle) && i + 1 < questionStream.length && /^questions?$/i.test(questionStream[i + 1].plain)) {
        secTitle = secTitle.replace(/\s+\d+$/, '').trim();
        i += 1;
      }
      currentSection = secTitle;
      continue;
    }

    // 2. Topic heading: e.g. "Profit and Loss 8 questions"
    const topMatch = p.match(topicRx);
    if (topMatch && p.length <= 72 && !/^(?:Q\d+|Answer|Concept|[A-E]\.|\d+\.)/i.test(p) && lookaheadHasQuestion(i)) {
      flushQuestion();
      currentTopic = topMatch[1].trim();
      continue;
    }

    // 3. New question start: "Q1", "Q2", ...
    const qStart = p.match(/^Q(\d{1,3})$/);
    if (qStart) {
      flushQuestion();
      curQ = {
        num: Number(qStart[1]),
        section: currentSection,
        topic: currentTopic,
        promptLines: [],
        options: [],
        answerLines: [],
        steps: [],
        conceptLines: []
      };
      qPhase = 'prompt';
      continue;
    }

    if (!curQ) continue;

    // 4. Answer line
    const ansStart = p.match(/^Answer\s*:\s*(.*)$/i);
    if (ansStart && (qPhase === 'prompt' || qPhase === 'options')) {
      qPhase = 'answer';
      if (ansStart[1].trim()) curQ.answerLines.push(ansStart[1].trim());
      continue;
    }

    // 5. Step-by-step solution header
    if (/^STEP-BY-STEP SOLUTION$/i.test(p)) {
      qPhase = 'steps';
      continue;
    }

    // 6. Concept line
    const conceptStart = p.match(/^Concept\s*:\s*(.*)$/i);
    if (conceptStart) {
      qPhase = 'concept';
      if (conceptStart[1].trim()) curQ.conceptLines.push(conceptStart[1].trim());
      continue;
    }

    // 7. Option lines (A. ... through E. ...)
    const optStart = p.match(/^([A-E])\.\s+(.*)$/);
    if (optStart && (qPhase === 'prompt' || qPhase === 'options')) {
      const expectedNext = String.fromCharCode(65 + curQ.options.length);
      if (optStart[1] === expectedNext || (qPhase === 'prompt' && optStart[1] === 'A')) {
        qPhase = 'options';
        curQ.options.push({ key: optStart[1], lines: [optStart[2].trim()] });
        continue;
      }
    }

    // 8. Append to active phase
    if (qPhase === 'prompt') {
      curQ.promptLines.push(e);
    } else if (qPhase === 'options') {
      if (curQ.options.length) {
        curQ.options[curQ.options.length - 1].lines.push(p);
      }
    } else if (qPhase === 'answer') {
      curQ.answerLines.push(p);
    } else if (qPhase === 'steps') {
      const stepMatch = p.match(/^(\d{1,2})\.\s+(.*)$/);
      if (stepMatch) {
        curQ.steps.push([stepMatch[2].trim()]);
      } else if (curQ.steps.length) {
        curQ.steps[curQ.steps.length - 1].push(p);
      } else {
        curQ.steps.push([p]);
      }
    } else if (qPhase === 'concept') {
      curQ.conceptLines.push(p);
    }
  }

  flushQuestion();

  return {
    ...companyMeta,
    examSubtitle: examSubtitle || `${companyMeta.name} Online Assessment`,
    testPattern,
    questions
  };
};

const extractAllCompanies = async (pdfPath) => {
  const buffer = fs.readFileSync(pdfPath);
  const parsed = await pdfParse(buffer, { pagerender: renderPageWithCoords });

  const rawPages = String(parsed.text || '')
    .split(PAGE_MARKER)
    .map((page) =>
      page
        .split('\n')
        .map((line) => {
          const sep = line.indexOf('@@');
          if (sep === -1) return null;
          const x = Number(line.slice(0, sep)) || 0;
          const raw = line.slice(sep + 2).trim();
          const plain = raw.replace(/\t+/g, ' ').replace(/\s+/g, ' ').trim();
          return { x, raw, plain };
        })
        .filter((e) => e && !isHeaderOrFooterLine(e.plain))
    );

  // Skip pages 1 & 2 (cover + contents table) so TOC doesn't false-trigger chapters
  const chapterMap = new Map();
  let activeCompany = null;

  for (let pIdx = 2; pIdx < rawPages.length; pIdx++) {
    for (const entry of rawPages[pIdx]) {
      const m = entry.plain.match(CHAPTER_HEADING_RX);
      if (m) {
        const num = Number(m[1]);
        const meta = COMPANY_BY_NUM.get(num);
        if (meta && meta.name.toLowerCase() === m[2].replace(/\s+/g, ' ').toLowerCase()) {
          activeCompany = meta;
          if (!chapterMap.has(meta.num)) chapterMap.set(meta.num, []);
          continue;
        }
      }
      if (activeCompany) {
        chapterMap.get(activeCompany.num).push(entry);
      }
    }
  }

  const results = [];
  for (const meta of COMPANIES) {
    const entries = chapterMap.get(meta.num) || [];
    results.push(parseCompanyChapter(meta, entries));
  }
  return { numPages: parsed.numpages, companies: results };
};

const run = async () => {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const pdfArg =
    args.find((a) => !a.startsWith('--')) || 'pdfs/TechUpdates_Company_Wise_Aptitude_Guide.pdf';
  const pdfPath = path.resolve(process.cwd(), pdfArg);

  if (!fs.existsSync(pdfPath)) {
    console.error(`PDF not found: ${pdfPath}`);
    console.error('Place TechUpdates_Company_Wise_Aptitude_Guide.pdf inside pdfs/ and re-run.');
    process.exit(1);
  }

  console.log(`Reading ${pdfPath} ...`);
  const { numPages, companies } = await extractAllCompanies(pdfPath);
  console.log(`Parsed ${numPages} pages across ${companies.length} companies:\n`);

  let totalParsed = 0;
  let totalMissingAns = 0;
  let totalMissingSteps = 0;
  let totalWithCode = 0;

  for (const c of companies) {
    const count = c.questions.length;
    const missingAns = c.questions.filter((q) => !q.answerRaw).length;
    const missingSteps = c.questions.filter((q) => !q.steps.length).length;
    const withCode = c.questions.filter((q) => Boolean(q.code)).length;
    const sections = [...new Set(c.questions.map((q) => q.section))].length;
    const topics = [...new Set(c.questions.map((q) => q.topic))].length;

    totalParsed += count;
    totalMissingAns += missingAns;
    totalMissingSteps += missingSteps;
    totalWithCode += withCode;

    const status = count === c.expected ? 'OK' : `DIFF (expected ${c.expected})`;
    console.log(
      `  ${String(c.num).padStart(2, ' ')}. ${c.name.padEnd(14)} | Qs: ${String(count).padStart(3)} [${status}] | Sections: ${sections} | Topics: ${String(topics).padStart(2)} | Code: ${String(withCode).padStart(2)} | Pattern rows: ${c.testPattern.rows.length} | NoAns: ${missingAns} | NoSteps: ${missingSteps}`
    );
  }

  console.log(
    `\nTOTAL: ${totalParsed} / 1318 questions | Code Qs: ${totalWithCode} | Missing Ans: ${totalMissingAns} | Missing Steps: ${totalMissingSteps}`
  );

  if (dryRun) {
    const outDir = path.resolve(process.cwd(), 'data');
    fs.mkdirSync(outDir, { recursive: true });
    const outPath = path.join(outDir, 'aptitude-preview.json');
    fs.writeFileSync(outPath, JSON.stringify(companies, null, 2), 'utf8');
    console.log(`\n[DRY RUN] Saved full JSON preview to ${outPath}`);
    return;
  }

  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!uri) {
    console.error('Error: MONGO_URI is missing in .env');
    process.exit(1);
  }

  await mongoose.connect(uri);

  try {
    await PrepCategory.findOneAndUpdate(
      { slug: 'company-aptitude' },
      {
        $set: {
          name: 'Company Wise Aptitude',
          slug: 'company-aptitude',
          group: 'Sheets',
          order: 2,
          h1: 'Company Wise Aptitude Questions',
          intro:
            'Practice 1,318 company-wise campus placement aptitude PYQs across 12 top recruiters with test patterns, section/topic filters, clickable options, and step-by-step solutions.',
          seoTitle: 'Company Wise Aptitude Questions & Solutions',
          seoDescription:
            '1,318 solved campus placement aptitude PYQs for TCS, Infosys, Wipro, Accenture, Cognizant, Capgemini, HCLTech, Tech Mahindra, Deloitte, IBM, LTIMindtree, and Zoho.'
        }
      },
      { upsert: true, new: true }
    );

    for (const c of companies) {
      let logoUrl = '';
      try {
        const resolved = await resolveCompanyFavicon(c.name, c.url);
        logoUrl = resolved?.logoUrl || '';
      } catch {}

      const sectionsList = [...new Set(c.questions.map((q) => q.section))];
      const summary = `${c.questions.length} solved ${c.name} aptitude PYQs across ${sectionsList.join(', ')} with test pattern and step-by-step solutions.`;

      await PrepItem.findOneAndUpdate(
        { slug: c.slug },
        {
          $set: {
            title: `${c.name} Aptitude Questions & Solutions`,
            slug: c.slug,
            category: 'company-aptitude',
            itemType: 'aptitude',
            companyName: c.name,
            logoUrl,
            summary,
            examSubtitle: c.examSubtitle,
            testPattern: c.testPattern,
            aptitudeQuestions: c.questions,
            content: '',
            order: c.num
          },
          $setOnInsert: {
            problems: [],
            views: 0
          }
        },
        { upsert: true, new: true }
      );

      console.log(`[SAVED] /prep/${c.slug} (${c.questions.length} Qs)`);
    }
  } finally {
    await mongoose.disconnect();
  }
};

run().catch((err) => {
  console.error('Aptitude import failed:', err);
  process.exit(1);
});
