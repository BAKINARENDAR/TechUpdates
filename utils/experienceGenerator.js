const { detectCodeLang, normalizeLang } = require('./codeHighlight');
const {
  cleanBatch,
  normalizeOfferType,
  normalizeVerdict,
  normalizeSourceLabel,
  detectSourceFromText
} = require('./experienceAnalyzer');

const toSlug = (str) =>
  String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 110);

const stripMarkdownToPlainText = (raw = '') => {
  const lines = String(raw || '')
    .replace(/\r\n?/g, '\n')
    .replace(/```[a-zA-Z0-9+#-]*\n?/g, '')
    .replace(/```/g, '')
    .split('\n');

  const cleaned = lines.map((rawLine) => {
    let line = rawLine.trim();
    if (!line) return '';
    if (/^[-*_]{3,}$/.test(line)) return '';
    line = line.replace(/^#{1,6}\s+/, '');
    line = line.replace(/^>\s+/, '');
    const isBullet = /^(?:[-*•▪▫▸►▻➤➢➔➜])\s+/.test(line);
    if (isBullet) {
      line = line.replace(/^(?:[-*•▪▫▸►▻➤➢➔➜])\s+/, '');
    }
    line = line
      .replace(/\[([^\]]+)\]\((?:https?:\/\/\vert{}\/)[^)]+\)/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/__([^_]+)__/g, '$1')
      .replace(/\*([^*\n]+)\*/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\*/g, '')
      .replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}\uFE0F]/gu, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    if (!line) return '';
    return isBullet ? `- ${line}` : line;
  });

  return cleaned.join('\n').replace(/\n{3,}/g, '\n\n').trim();
};

const isStrongCodeStart = (line) => {
  const t = String(line || '').trim();
  if (!t) return false;
  return (
    /^#include\s*[<"]/.test(t) ||
    /^using\s+namespace\s+\w+\s*;/.test(t) ||
    /^import\s+(?:java\.|[\w.]+|\{)/.test(t) ||
    /^from\s+[\w.]+\s+import\s+/.test(t) ||
    /^(?:public|private|protected)\s+(?:static\s+)?(?:final\s+)?(?:class|interface|void|int|long|double|boolean|String|List|Map|int\[\])/.test(t) ||
    /^(?:def|async\s+def)\s+[A-Za-z_]\w*\s*\(.*\)\s*(?:->.*)?:\s*$/.test(t) ||
    /^(?:class|struct)\s+[A-Za-z_]\w*(?:\s*[:{<(]|$)/.test(t) ||
    /^(?:function\s+[A-Za-z_]\w*\s*\(|(?:const|let|var)\s+[A-Za-z_]\w*\s*=\s*(?:async\s*)?\([^)]*\)\s*=>)/.test(t) ||
    /^(?:vector|unordered_map|unordered_set|map|set|priority_queue|int|long\s+long|bool|string|void|auto)\s+[A-Za-z_]\w*\s*(?:\(|=|;|\[)/.test(t) ||
    /^(?:SELECT|WITH|INSERT\s+INTO|UPDATE\s+\w+|DELETE\s+FROM|CREATE\s+TABLE)\b/i.test(t)
  );
};

const scoreCodeLine = (line) => {
  const raw = String(line || '');
  const t = raw.trim();
  if (!t) return 0;
  if (/^(?:round|question|q|tip|note|step|verdict|role|company|ctc|stipend|batch|status)\s*\d*\s*[:\-]/i.test(t) && !/[;{}()=>]/.test(t)) return -3;
  if (/^\d+\.\s+[A-Z][a-z]+\s+[a-z]+\s+[a-z]+/.test(t) && !/[;{}()=<>]/.test(t)) return -3;
  if (/^[-*]\s+[A-Z]/.test(t) && !/[;{}()=<>`]|->|::/.test(t)) return -3;

  let score = 0;
  if (isStrongCodeStart(t)) score += 3;
  if (/[;{}]\s*$/.test(t)) score += 2;
  if (/^\s{2,}\S/.test(raw) || /^\t\S/.test(raw)) score += 1;
  if (/^(?:\/\/|\/\*|\*\/|#\s)/.test(t)) score += 1;
  if (/\b(?:return|if|else|elif|for|while|switch|case|break|continue|new|nullptr|console\.log|System\.out|cout\s*<<|cin\s*>>)\b/.test(t)) score += 2;
  if (/(?:==|!=|<=|>=|&&|\|\||->|::|=>|\+\+|--|\+=|-=)/.test(t)) score += 1;
  if (/^\s*[A-Za-z_]\w*(?:\[[^\]]+\])?\s*=\s*.+/.test(t) && !/\bwas\b|\bwere\b/i.test(t)) score += 1;
  if (/[A-Za-z_]\w*\s*\([^)]*\)/.test(t) && /[;:{]$|^\s*return\b|^\s*print\b/.test(t)) score += 1;
  if (/[.!?]\s*$/.test(t) && /^[A-Z][a-z]+\s+/.test(t) && !/[;{}()=<>]/.test(t)) score -= 3;
  return score;
};

const extractCodeSnippetsFromText = (rawInput = '') => {
  const src = String(rawInput || '');
  if (!src.trim()) return { cleanText: '', codeBlocks: [], combinedCode: '' };

  const codeBlocks = [];
  const makeMarker = (lang, code) => {
    const cleanCode = String(code || '').replace(/^\r?\n/, '').replace(/\s+$/, '');
    const finalLang = normalizeLang(lang) !== 'code' ? normalizeLang(lang) : detectCodeLang(cleanCode);
    codeBlocks.push({ lang: finalLang, code: cleanCode });
    return `\n[Code Snippet ${codeBlocks.length}: ${finalLang}]\n`;
  };

  let working = src.replace(/```([a-zA-Z0-9+#-]*)\r?\n?([\s\S]*?)```/g, (_, lang, code) => {
    if (!String(code || '').trim()) return '';
    return makeMarker(lang, code);
  });

  const lines = working.split(/\r?\n/);
  const outLines = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (isStrongCodeStart(line)) {
      const buf = [line];
      let j = i + 1;
      let braceDepth = (line.match(/\{/g) || []).length - (line.match(/\}/g) || []).length;
      let blankStreak = 0;

      while (j < lines.length) {
        const nextLine = lines[j];
        const trimmed = nextLine.trim();
        if (!trimmed) {
          blankStreak += 1;
          if (braceDepth <= 0 && blankStreak >= 2) break;
          buf.push(nextLine);
          j += 1;
          continue;
        }
        const s = scoreCodeLine(nextLine);
        if (braceDepth > 0 || s >= 1 || (s === 0 && /^\s+/.test(nextLine))) {
          blankStreak = 0;
          braceDepth += (nextLine.match(/\{/g) || []).length - (nextLine.match(/\}/g) || []).length;
          buf.push(nextLine);
          j += 1;
          continue;
        }
        break;
      }

      while (buf.length && !buf[buf.length - 1].trim()) buf.pop();
      const nonEmptyCount = buf.filter((l) => l.trim()).length;
      const joined = buf.join('\n');
      const strongSignals = (joined.match(/;|{|\}|#include|public\s+static|\bdef\s+|\bSELECT\b[\s\S]+\bFROM\b|return\s+/gi) || []).length;

      if (nonEmptyCount >= 3 || (nonEmptyCount >= 2 && strongSignals >= 2)) {
        outLines.push(makeMarker('', joined).trim());
        i = j;
        continue;
      }
    }
    outLines.push(line);
    i += 1;
  }

  const cleanText = outLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  const combinedCode = codeBlocks
    .map((b) => `\`\`\`${b.lang}\n${b.code}\n\`\`\``)
    .join('\n\n');

  return { cleanText, codeBlocks, combinedCode };
};

const ASSIST_PROMPTS = {
  seo: {
    expectJson: true,
    system: [
      'You are an SEO assistant for techupdates.me (engineering internships, DSA sheets, OA prep, and interview experiences for India).',
      'Return ONLY valid JSON with these exact keys:',
      '{ "h1": "", "intro": "", "seoTitle": "", "seoDescription": "", "ogTitle": "", "ogDescription": "", "keywords": "" }',
      'Rules: Do NOT include cycle years like 2026-27 unless explicitly requested. Keep seoTitle under 60 chars, seoDescription under 155 chars, clear and search-friendly.'
    ].join('\n')
  },
  analyze_dsa: {
    expectJson: true,
    system: [
      'You analyze a DSA / LeetCode / coding problem link or title for techupdates.me.',
      'Return ONLY valid JSON with these exact keys:',
      '{ "title": "", "company": "", "topic": "", "difficulty": "Easy|Medium|Hard", "platform": "" }',
      'Use only clear facts from the input/fetched page. Do not invent broken URLs.'
    ].join('\n')
  },
  analyze_experience: {
    expectJson: true,
    system: [
      'You analyze an interview experience link or pasted raw text for techupdates.me.',
      'Return ONLY valid JSON with these exact keys:',
      '{ "company": "", "title": "", "role": "", "offerType": "On-Campus|Off-Campus|Referral|", "verdict": "Selected|Rejected|Pending|", "batch": "", "source": "", "evidence": "" }',
      'Rules: Leave offerType blank if ambiguous. Leave batch as "" if no graduation/drive year is explicitly stated (never default to 2026). Set source to the plain platform name if obvious (LeetCode, GeeksforGeeks, Medium, LinkedIn, Reddit, TechUpdates).'
    ].join('\n')
  },
  extract_experience_facts: {
    expectJson: true,
    system: [
      'You are a strict fact-extraction engine for techupdates.me.',
      'Your job is to extract ONLY objective, factual details from the raw interview report so a separate writer can produce a completely original article without copying any wording.',
      'Return ONLY valid JSON with these exact keys:',
      JSON.stringify({
        company: '',
        role: '',
        offerType: 'On-Campus | Off-Campus | Referral | empty string if unclear',
        verdict: 'Selected | Rejected | Pending | empty string if unclear',
        batch: '4-digit year string ONLY if explicitly stated, else empty string',
        source: 'Plain name: LeetCode, GeeksforGeeks, Medium, LinkedIn, Reddit, TakeUforward, CodingNinjas, or TechUpdates',
        roundCount: 0,
        rounds: [
          {
            name: 'e.g. Online Assessment / Technical Round 1 / Managerial / HR',
            format: 'e.g. Online test / Live coding / System design / Behavioral',
            duration: 'only if stated, else empty',
            difficulty: 'Easy | Medium | Hard | Mixed',
            topics: ['DSA topic or CS subject'],
            questionConcepts: ['Short factual summary of each concept/problem, NO copied wording'],
            hasCodeSnippet: false,
            outcomeNote: 'short factual note if stated'
          }
        ],
        coreSubjectsAsked: [],
        preparationTopics: [],
        keyTakeaways: ['short factual preparation point'],
        originalCodeNeeded: false
      }),
      'Strict rules:',
      '1. DO NOT copy sentences, anecdotes, greetings, or narrative phrasing from the source.',
      '2. Convert every question into a concise generic concept (e.g. "Merge overlapping intervals" instead of pasted problem text).',
      '3. Leave batch as "" if not explicitly stated. Never guess 2026.',
      '4. Do NOT include any URLs or author usernames/names.'
    ].join('\n')
  },
  write_original_experience: {
    expectJson: true,
    system: [
      'You are the senior technical editor for techupdates.me, writing original, helpful, AdSense-safe, search-optimized interview experience articles for engineering students in India.',
      'You are given ONLY an extracted JSON fact sheet (plus optional code snippets & admin tweaks). Write a fresh, structured article completely from scratch in your own clear, direct editorial voice.',
      'Return ONLY valid JSON with these exact keys:',
      JSON.stringify({
        title: 'Clear H1 targeting search intent, e.g. Company Role Interview Experience (On-Campus) — Rounds & Questions (include year ONLY if present in facts)',
        articleSlug: 'lowercase-kebab-case-slug-max-85-chars',
        role: 'Clean concise role label e.g. SDE Intern, SWE-1, Data Analyst',
        offerType: 'On-Campus | Off-Campus | Referral',
        verdict: 'Selected | Rejected | Pending',
        batch: '4-digit year ONLY if present in facts, else empty string ""',
        source: 'Plain text label e.g. LeetCode, GeeksforGeeks, Medium, LinkedIn, or TechUpdates',
        summary: '1-2 sentence scannable summary under 220 characters',
        seoTitle: 'Under 60 chars, search-focused, no cycle ranges like 2026-27',
        seoDescription: 'Under 155 chars, factual & compelling for Google SERP',
        targetKeyword: 'e.g. atlassian sde 2 interview experience',
        faqs: [
          { question: 'Concise company-specific question?', answer: 'Concise factual answer under 260 chars.' }
        ],
        content: 'Full structured Markdown article'
      }),
      'Strict Markdown rules for "content":',
      '- Use clean `##` headings: `## Overview`, `## Hiring Process Snapshot` (compact Markdown table of Round | Focus | Difficulty), `## Round-by-Round Breakdown` (use `### Round 1: ...` with concise bullets and paraphrased problem concepts), `## Topics & Concepts Tested`, and `## How to Prepare`.',
      '- Add 1–3 useful internal Markdown links using ONLY TechUpdates relative paths when relevant: `[Company-Wise DSA Sheets](/prep)`, `[DSA Pattern-Wise Sheet](/prep?category=dsa-pattern-wise)`, `[Online Assessment (OA) Questions](/oa)`.',
      '- NEVER include any external/outbound URL (`http://` or `https://`).',
      '- If code snippets are provided, place a clean, equivalent, well-formatted, comment-free code block inside the relevant round using fenced syntax (```cpp, ```java, ```python, ```javascript, or ```sql) and briefly explain the approach + Time/Space complexity.',
      '- Do NOT add personal first-person stories ("I walked in...") unless facts indicate a direct TechUpdates student submission; keep an authoritative third-person editorial breakdown.',
      '- If source is external (not TechUpdates), end the article with a single italic line: `*Structured from a publicly shared candidate report on {source}.*`',
      '- Provide 2 to 4 concise, useful company/process FAQs in the `faqs` array.'
    ].join('\n')
  },
  extract_job: {
    expectJson: false,
    plainText: true,
    system: [
      'You extract clean, structured job listing details for techupdates.me from a career portal URL or pasted job text.',
      'Output PLAIN TEXT ONLY. NEVER use asterisks (* or **), markdown hashes (#), backticks, emojis, or promotional WhatsApp/Telegram lines.',
      'Use clean plain-text headings on their own line (such as Overview, About the Role, Responsibilities, Eligibility, Skills Required) and plain hyphen bullets (- item).'
    ].join('\n')
  },
  clean_job: {
    expectJson: false,
    plainText: true,
    system: [
      'You clean and format job descriptions for techupdates.me.',
      'Output PLAIN TEXT ONLY. Strictly remove ALL asterisks (* and **), markdown hashes (#), decorative symbols, emojis, and WhatsApp/Telegram/YouTube promo lines.',
      'Organize into clean plain-text sections (About the Role, Responsibilities, Eligibility, Skills Required) using plain hyphen bullets (- item) and blank lines between sections.'
    ].join('\n')
  },
  explain_code: {
    expectJson: false,
    system: [
      'You are a DSA mentor writing simple, clear explanations for techupdates.me.',
      'Analyze the provided code and respond in clean Markdown with:',
      '## Approach (in easy words)\n## Step-by-Step Walkthrough\n## Edge Cases\n## Time & Space Complexity\nPlus the clean code block wrapped in ```cpp (or the detected language) if helpful.'
    ].join('\n')
  },
  general: {
    expectJson: false,
    system: 'You are TU Bot, a concise and practical editing assistant for techupdates.me. Follow the admin instruction directly.'
  }
};

const normalizeGeneratedArticle = (parsed, facts = {}, meta = {}) => {
  const safeFacts = facts && typeof facts === 'object' ? facts : {};
  const srcObj = parsed && typeof parsed === 'object' ? parsed : {};
  const rawTitle = String(srcObj.title || `${safeFacts.company || meta.company || 'Company'} ${safeFacts.role || 'SDE'} Interview Experience`).trim();
  const role = String(srcObj.role || safeFacts.role || 'SDE / Intern').trim().slice(0, 100);
  const offerType = normalizeOfferType(srcObj.offerType || safeFacts.offerType) || 'Off-Campus';
  const verdict = normalizeVerdict(srcObj.verdict || safeFacts.verdict) || 'Selected';
  const batch = cleanBatch(srcObj.batch !== undefined ? srcObj.batch : safeFacts.batch);
  const source = normalizeSourceLabel(srcObj.source || safeFacts.source || meta.detectedSource || 'TechUpdates', meta.url || '');
  const articleSlug = toSlug(srcObj.articleSlug || rawTitle) || 'interview-experience';
  const faqs = Array.isArray(srcObj.faqs)
    ? srcObj.faqs
        .filter((f) => f && String(f.question || '').trim() && String(f.answer || '').trim())
        .slice(0, 6)
        .map((f) => ({
          question: String(f.question).trim().slice(0, 260),
          answer: String(f.answer).trim().slice(0, 1000)
        }))
    : [];

  const cleanContent = String(srcObj.content || '')
    .replace(/\[([^\]]+)\]\((https?:\/\/(?!techupdates\.me\/|www\.techupdates\.me\/)[^)]+)\)/gi, '$1')
    .trim();

  return {
    title: rawTitle.slice(0, 220),
    articleSlug,
    role,
    offerType,
    verdict,
    batch,
    source,
    summary: String(srcObj.summary || '').trim().slice(0, 400),
    seoTitle: String(srcObj.seoTitle || rawTitle).trim().slice(0, 180),
    seoDescription: String(srcObj.seoDescription || srcObj.summary || '').trim().slice(0, 300),
    targetKeyword: String(srcObj.targetKeyword || `${safeFacts.company || ''} ${role} interview experience`.trim()).trim().slice(0, 200),
    faqs,
    content: cleanContent
  };
};

module.exports = {
  ASSIST_PROMPTS,
  extractCodeSnippetsFromText,
  normalizeGeneratedArticle,
  stripMarkdownToPlainText,
  detectSourceFromText,
  toSlug
};
