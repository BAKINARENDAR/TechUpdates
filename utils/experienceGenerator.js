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

const parseJsonSafe = (raw) => {
  const s = String(raw || '').trim();
  if (!s) return null;
  const unfenced = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

  const tryParse = (candidate) => {
    try {
      return JSON.parse(candidate);
    } catch {
      try {
        // Repair invalid backslash escapes (e.g. \cdot, \times) inside JSON strings
        const repaired = candidate.replace(/\\(?!["\\/bfnrtu])/g, '\\\\');
        return JSON.parse(repaired);
      } catch {
        return null;
      }
    }
  };

  const direct = tryParse(unfenced);
  if (direct && typeof direct === 'object') return direct;

  const start = unfenced.indexOf('{');
  const end = unfenced.lastIndexOf('}');
  if (start !== -1 && end > start) {
    const sliced = tryParse(unfenced.slice(start, end + 1));
    if (sliced && typeof sliced === 'object') return sliced;
  }
  return null;
};

const unescapeJsonStringFragment = (str = '') =>
  String(str || '')
    .replace(/\\r\\n/g, '\n')
    .replace(/\\n/g, '\n')
    .replace(/\\t/g, '\t')
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, '\\');

const unwrapOuterMarkdownFence = (md = '') => {
  const s = String(md || '').trim();
  if (/^```(?:markdown|md)\s*\r?\n/i.test(s) && /\r?\n```\s*$/.test(s)) {
    return s.replace(/^```(?:markdown|md)\s*\r?\n/i, '').replace(/\r?\n```\s*$/, '').trim();
  }
  return s;
};

const recoverFromMalformedArticleJson = (rawText = '') => {
  const s = String(rawText || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  const contentKeyIdx = s.search(/"content"\s*:\s*"/);
  if (contentKeyIdx === -1) return null;

  const beforeContent = s.slice(0, contentKeyIdx).replace(/,\s*$/, '') + '\n}';
  const meta = parseJsonSafe(beforeContent) || {};

  const afterMatch = s.slice(contentKeyIdx).match(/^"content"\s*:\s*"([\s\S]*)$/);
  if (!afterMatch) return null;

  let rawContent = afterMatch[1]
    .replace(/"\s*,?\s*\}\s*$/, '')
    .replace(/"\s*$/, '');

  return {
    meta,
    content: unescapeJsonStringFragment(rawContent).trim()
  };
};

const parseGeneratedArticleResponse = (rawOutput = '') => {
  const raw = String(rawOutput || '').trim();
  if (!raw) return { meta: {}, content: '' };

  // Primary format: ===META_JSON=== ... ===ARTICLE_MARKDOWN=== ...
  const delimMatch = raw.match(
    /(?:===META_JSON===)?([\s\S]*?)===ARTICLE_MARKDOWN===([\s\S]*)$/i
  );
  if (delimMatch) {
    const metaPart = delimMatch[1].replace(/===META_JSON===/gi, '').trim();
    const mdPart = unwrapOuterMarkdownFence(delimMatch[2]);
    const meta = parseJsonSafe(metaPart) || {};
    return { meta, content: mdPart };
  }

  // Fallback 1: Model returned valid JSON with a "content" field
  const parsedJson = parseJsonSafe(raw);
  if (parsedJson && typeof parsedJson === 'object' && typeof parsedJson.content === 'string') {
    const { content, ...meta } = parsedJson;
    return { meta, content: unwrapOuterMarkdownFence(content) };
  }

  // Fallback 2: Model returned malformed/truncated JSON with a "content" field
  if (/^\s*(?:```json)?\s*\{/i.test(raw) && /"content"\s*:/i.test(raw)) {
    const recovered = recoverFromMalformedArticleJson(raw);
    if (recovered && recovered.content) {
      return { meta: recovered.meta, content: unwrapOuterMarkdownFence(recovered.content) };
    }
  }

  // Fallback 3: Model returned plain Markdown directly
  return { meta: {}, content: unwrapOuterMarkdownFence(raw) };
};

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
      .replace(/\[([^\]]+)\]\((?:https?:\/\/|\/)[^)]+\)/g, '$1')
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

const countExtractedQuestions = (facts = {}) => {
  if (!facts || typeof facts !== 'object') return 0;
  let total = 0;
  if (Array.isArray(facts.rounds)) {
    for (const r of facts.rounds) {
      if (Array.isArray(r?.questions)) total += r.questions.length;
      else if (Array.isArray(r?.questionConcepts)) total += r.questionConcepts.length;
    }
  }
  if (Array.isArray(facts.unassignedQuestions)) {
    total += facts.unassignedQuestions.length;
  }
  return total;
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
      'You are an exhaustive, copyright-safe fact-extraction engine for techupdates.me.',
      'Your job is to capture EVERY SINGLE factual detail and EVERY SINGLE interview question (with requirements, constraints, follow-ups, and approaches) from the pasted report without omitting ANY question and without copying verbatim sentences.',
      'Return ONLY valid JSON with these exact keys:',
      JSON.stringify({
        company: '',
        role: '',
        offerType: 'On-Campus | Off-Campus | Referral | empty string if unclear',
        verdict: 'Selected | Rejected | Pending | empty string if unclear',
        batch: '4-digit year string ONLY if explicitly stated, else empty string',
        source: 'Plain name: LeetCode, GeeksforGeeks, Medium, LinkedIn, Reddit, TakeUforward, CodingNinjas, or TechUpdates',
        candidateContext: 'Brief factual background if mentioned (e.g. 2 YOE backend, final-year B.Tech), else empty string',
        contentProfile: 'multi-round-loop | oa-and-interviews | oa-only | system-design-heavy | coding-deep-dive | campus-drive | short-note',
        recommendedSections: [
          'Most natural H2 headings tailored specifically to what is in THIS report'
        ],
        rounds: [
          {
            name: 'Exact round name/stage from report',
            format: 'e.g. 90-min HackerRank test / 60-min live coding / System design / Behavioral',
            duration: 'only if stated, else empty',
            difficulty: 'Easy | Medium | Hard | Mixed',
            questions: [
              {
                category: 'DSA | System Design (HLD) | Low-Level Design (LLD) | SQL | Core CS | Project | Behavioral / HR | Aptitude / MCQ | Debugging',
                title: 'Specific problem name or question topic',
                problemDetails: 'Complete factual explanation of what the question asked, including constraints, edge cases, input/output rules, or design requirements — paraphrased cleanly, NEVER skipped',
                followUps: ['Every follow-up question, optimization constraint, or scalability probe mentioned'],
                approachOrAnswer: 'Solution approach, data structures, time/space complexity in plain text (no LaTeX), design choices, or answer discussed',
                codeSnippetRef: 'e.g. Code Snippet 1 if a code block belongs here, else empty'
              }
            ],
            outcomeNote: 'short factual note about round result/feedback if stated'
          }
        ],
        unassignedQuestions: [
          {
            category: 'DSA | Core CS | SQL | Project | Behavioral / HR | System Design',
            title: 'Any question mentioned outside a numbered round',
            problemDetails: 'Complete factual details of what was asked',
            followUps: [],
            approachOrAnswer: ''
          }
        ],
        coreSubjectsAsked: ['Specific OS, DBMS, CN, OOPS, or language topics mentioned'],
        projectDiscussionPoints: ['Specific architecture or resume/project questions mentioned'],
        keyTakeaways: ['Concrete preparation or interview lessons mentioned'],
        compensationOrTimelineNote: 'Only if explicitly mentioned, else empty'
      }),
      'Strict rules:',
      '1. ZERO QUESTION OMISSION: Every single coding problem, SQL query, LLD/HLD prompt, Core CS question, project question, MCQ topic, follow-up, and HR/behavioral question mentioned in the input MUST be extracted as its own item in rounds[].questions or unassignedQuestions.',
      '2. NO VERBATIM COPYING: Rewrite each question description into clean, objective factual phrasing.',
      '3. NO LATEX: Write complexity as plain text like O(N log N) or O(10^4 * 8), never $...$ or \\cdot.',
      '4. Leave batch as "" if not explicitly stated. Never guess 2026.',
      '5. Do NOT include any external URLs or author names/handles.'
    ].join('\n')
  },
  write_original_experience: {
    expectJson: false,
    system: [
      'You are the senior technical editor for techupdates.me, writing original, deeply helpful, AdSense-safe, search-optimized interview experience articles for engineering students and developers in India.',
      'You receive a structured JSON fact sheet (plus optional code snippets & admin tweaks).',
      '',
      'CRITICAL OUTPUT FORMAT — YOU MUST OUTPUT EXACTLY TWO SECTIONS SEPARATED BY THESE TWO MARKER LINES:',
      '===META_JSON===',
      '{',
      '  "title": "Clear H1 targeting search intent (include year ONLY if present in facts)",',
      '  "articleSlug": "lowercase-kebab-case-slug-max-85-chars",',
      '  "role": "Clean concise role label e.g. SDE-1 Backend, SDE Intern",',
      '  "offerType": "On-Campus | Off-Campus | Referral",',
      '  "verdict": "Selected | Rejected | Pending",',
      '  "batch": "4-digit year ONLY if present in facts, else empty string",',
      '  "source": "Plain text label e.g. LeetCode, GeeksforGeeks, Medium, LinkedIn, or TechUpdates",',
      '  "summary": "1-2 sentence scannable summary under 220 characters",',
      '  "seoTitle": "Under 60 chars, search-focused, no cycle ranges like 2026-27",',
      '  "seoDescription": "Under 155 chars, factual & compelling for Google SERP",',
      '  "targetKeyword": "e.g. juspay sde 1 backend interview experience",',
      '  "questionsIncluded": 10,',
      '  "faqs": [',
      '    { "question": "Concise company-specific question?", "answer": "Concise factual answer under 260 chars." }',
      '  ]',
      '}',
      '===ARTICLE_MARKDOWN===',
      '(Write the complete, beautifully formatted Markdown article directly here — NEVER put the article inside the JSON above and NEVER wrap the whole article in a ```markdown fence.)',
      '',
      'NON-NEGOTIABLE CONTENT & STRUCTURE RULES:',
      '1. NEVER OMIT ANY QUESTION: Every single question and follow-up from facts.rounds[].questions and facts.unassignedQuestions MUST appear clearly in the article with its full requirements/constraints and the discussed approach/answer (if present). Give each coding/design question a clear subheading (e.g. `### 1. Problem Name`) or crisp Q&A bullet so readers can study every exact question asked.',
      '2. ADAPTIVE STRUCTURE (NO SINGLE RIGID TEMPLATE): Design your `##` headings organically around `facts.contentProfile`, `facts.recommendedSections`, and what THIS specific experience actually emphasizes:',
      '   - For multi-round loops, open with a short context paragraph and a compact Markdown table only if helpful, then give each stage its own tailored section matching its real focus (e.g. `## Online Assessment`, `## Hackathon Part A & B`, `## LLD & System Design`, `## Behavioral & Final Discussion`).',
      '   - For OA-only or coding-only reports, skip multi-round filler and focus directly on test format and every coding/MCQ question.',
      '   - For short reports, stay concise and honest—never pad with empty boilerplate headings.',
      '3. CLEAN FORMATTING & NO LATEX: Never use `$...$`, `\\cdot`, `\\times`, or LaTeX syntax. Write time/space complexity cleanly in backticks like `` `O(N log N)` `` or `` `O(10^4 * 8)` ``.',
      '4. CODE BLOCKS: Whenever code snippets are supplied (or clearly helpful for a coding question), include a clean, comment-free fenced code block (```cpp, ```java, ```python, ```javascript, or ```sql) directly under the matching question, followed by a concise approach + complexity note.',
      '5. COPYRIGHT & ZERO OUTBOUND LINKS: Write freshly in clear third-person editorial prose. NEVER include any external `http://` or `https://` URL anywhere. Naturally include 1–3 relative TechUpdates links where relevant: `[Company-Wise DSA Sheets](/prep)`, `[DSA Pattern-Wise Sheet](/prep?category=dsa-pattern-wise)`, `[Online Assessment (OA) Questions](/oa)`.',
      '6. If source is external (not TechUpdates), end the Markdown article with a single italic line: `*Structured from a publicly shared candidate report on {source}.*`'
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
  const rawTitle = String(
    srcObj.title || `${safeFacts.company || meta.company || 'Company'} ${safeFacts.role || 'SDE'} Interview Experience`
  ).trim();
  const role = String(srcObj.role || safeFacts.role || 'SDE / Intern').trim().slice(0, 100);
  const offerType = normalizeOfferType(srcObj.offerType || safeFacts.offerType) || 'Off-Campus';
  const verdict = normalizeVerdict(srcObj.verdict || safeFacts.verdict) || 'Selected';
  const batch = cleanBatch(srcObj.batch !== undefined ? srcObj.batch : safeFacts.batch);
  const source = normalizeSourceLabel(
    srcObj.source || safeFacts.source || meta.detectedSource || 'TechUpdates',
    meta.url || ''
  );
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

  let rawContent = String(srcObj.content || '').trim();
  // Safety net: never allow a raw JSON dump to survive as article content
  if (/^\s*(?:```json)?\s*\{[\s\S]*"content"\s*:/i.test(rawContent)) {
    const rescued = parseGeneratedArticleResponse(rawContent);
    if (rescued && rescued.content && !/^\s*\{[\s\S]*"content"\s*:/i.test(rescued.content)) {
      rawContent = rescued.content;
    }
  }

  // Clean stray LaTeX math symbols & external links
  const cleanContent = rawContent
    .replace(/\[([^\]]+)\]\((https?:\/\/(?!techupdates\.me\/|www\.techupdates\.me\/)[^)]+)\)/gi, '$1')
    .replace(/\$([^$\n]{1,80})\$/g, (_, expr) =>
      '`' +
      expr
        .replace(/\\cdot/g, '*')
        .replace(/\\times/g, 'x')
        .replace(/\\le\b/g, '<=')
        .replace(/\\ge\b/g, '>=')
        .replace(/\\log\b/g, 'log')
        .replace(/\s{2,}/g, ' ')
        .trim() +
      '`'
    )
    .trim();

  const extractedCount = countExtractedQuestions(safeFacts);
  const parsedCount = Number(srcObj.questionsIncluded);
  const questionsIncluded =
    Number.isFinite(parsedCount) && parsedCount > 0 ? parsedCount : extractedCount;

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
    targetKeyword: String(
      srcObj.targetKeyword || `${safeFacts.company || ''} ${role} interview experience`.trim()
    )
      .trim()
      .slice(0, 200),
    questionsIncluded,
    faqs,
    content: cleanContent
  };
};

module.exports = {
  ASSIST_PROMPTS,
  parseJsonSafe,
  parseGeneratedArticleResponse,
  extractCodeSnippetsFromText,
  countExtractedQuestions,
  normalizeGeneratedArticle,
  stripMarkdownToPlainText,
  detectSourceFromText,
  toSlug
};
