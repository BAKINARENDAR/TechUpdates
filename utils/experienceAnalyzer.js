const normalizeOfferType = (raw) => {
    const v = String(raw || '').trim().toLowerCase();
    if (!v) return null;
    if (/on[\s-]?campus|campus\s*(drive|placement)|pool\s*campus/.test(v)) return 'On-Campus';
    if (/off[\s-]?campus|offcampus|direct\s*apply|career\s*portal/.test(v)) return 'Off-Campus';
    if (/referral|referred/.test(v)) return 'Referral';
    return null;
};

const normalizeVerdict = (raw) => {
    const v = String(raw || '').trim().toLowerCase();
    if (!v) return null;
    if (/reject|not\s*selected|no\s*offer|declin/.test(v)) return 'Rejected';
    if (/select|offer|hired|accept/.test(v)) return 'Selected';
    if (/pend|wait|await|hold/.test(v)) return 'Pending';
    return null;
};

const cleanBatch = (val) => {
    const b = String(val || '').trim().slice(0, 40);
    if (!b || /^(?:-+|–|—|n\/?a|none|null|undefined|unknown)$/i.test(b)) return '';
    return b;
};

const detectSource = (url) => {
    const u = String(url || '').toLowerCase();
    if (!u) return 'TechUpdates';
    if (u.includes('geeksforgeeks.org')) return 'GeeksforGeeks';
    if (u.includes('leetcode.com')) return 'LeetCode';
    if (u.includes('medium.com')) return 'Medium';
    if (u.includes('linkedin.com')) return 'LinkedIn';
    if (u.includes('reddit.com')) return 'Reddit';
    if (u.includes('github.com')) return 'GitHub';
    if (u.includes('takeuforward.org')) return 'TakeUforward';
    if (u.includes('naukri.com') || u.includes('codingninjas.com')) return 'CodingNinjas';
    if (u.includes('glassdoor.')) return 'Glassdoor';
    if (u.includes('ambitionbox.com')) return 'AmbitionBox';
    if (u.includes('codeforces.com')) return 'Codeforces';
    if (u.includes('codechef.com')) return 'CodeChef';
    if (u.includes('hackerrank.com')) return 'HackerRank';
    if (u.includes('hackerearth.com')) return 'HackerEarth';
    return 'Community Report';
};

const normalizeSourceLabel = (rawSource, fallbackUrl = '') => {
    const s = String(rawSource || '').trim();
    if (!s) return detectSource(fallbackUrl);
    const low = s.toLowerCase();
    if (low === 'leetcode discuss' || low === 'leetcode') return 'LeetCode';
    if (low === 'gfg' || low === 'geeksforgeeks') return 'GeeksforGeeks';
    if (low === 'code360' || low === 'codingninjas' || low === 'coding ninjas') return 'CodingNinjas';
    if (low === 'takeuforward' || low === 'tuf') return 'TakeUforward';
    if (low === 'external source') return detectSource(fallbackUrl);
    return s.slice(0, 60);
};

const detectSourceFromText = (text = '', fallbackUrl = '') => {
    const cleanUrl = String(fallbackUrl || '').trim();
    if (cleanUrl) return detectSource(cleanUrl);
    const sample = String(text || '').slice(0, 1200).toLowerCase();
    if (/\bleetcode\s+discuss\b|\bupvote\b[\s\S]{0,60}\bcomments\b|\bleetcode\.com\b/.test(sample)) return 'LeetCode';
    if (/\bgeeksforgeeks\b|\bgfg\b/.test(sample)) return 'GeeksforGeeks';
    if (/\bmedium\.com\b|\bclap\b[\s\S]{0,40}\bmin\s+read\b/.test(sample)) return 'Medium';
    if (/\br\/\w+\b|\breddit\b/.test(sample)) return 'Reddit';
    if (/\blinkedin\b/.test(sample)) return 'LinkedIn';
    if (/\btakeuforward\b|\btuf\b/.test(sample)) return 'TakeUforward';
    if (/\bcodingninjas\b|\bcode360\b/.test(sample)) return 'CodingNinjas';
    if (/\bglassdoor\b/.test(sample)) return 'Glassdoor';
    if (/\bambitionbox\b/.test(sample)) return 'AmbitionBox';
    return 'TechUpdates';
};

const isBlockedHost = (hostname) => {
    const h = String(hostname || '').toLowerCase();
    return (
        !h ||
        h === 'localhost' ||
        h === '::1' ||
        /^127\./.test(h) ||
        /^10\./.test(h) ||
        /^169\.254\./.test(h) ||
        /^192\.168\./.test(h) ||
        /^172\.(1[6-9]|2\d|3[01])\./.test(h)
    );
};

const decodeHtmlEntities = (s) =>
    String(s || '')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/&quot;/gi, '"')
        .replace(/&#39;|&apos;/gi, "'")
        .replace(/&#(\d+);/g, (_, n) => {
            const code = Number(n);
            return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : '';
        })
        .replace(/&#x([0-9a-f]+);/gi, (_, h) => {
            const code = parseInt(h, 16);
            return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : '';
        });

const getMetaContent = (rawHtml, key) => {
    const esc = String(key || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rx1 = new RegExp('<meta[^>]+(?:name|property)=["\']' + esc + '["\'][^>]+content=["\']([\\s\\S]*?)["\'][^>]*>', 'i');
    const rx2 = new RegExp('<meta[^>]+content=["\']([\\s\\S]*?)["\'][^>]+(?:name|property)=["\']' + esc + '["\'][^>]*>', 'i');
    const m = rawHtml.match(rx1) || rawHtml.match(rx2);
    return m ? decodeHtmlEntities(m[1]).replace(/\s+/g, ' ').trim() : '';
};

const isBlockedPage = (pageTitle, bodyText) => {
    const sample = String(pageTitle || '') + ' ' + String(bodyText || '').slice(0, 900);
    return /\b(?:just a moment\.{0,3}|attention required!\s*\|\s*cloudflare|access denied|enable javascript and cookies|checking your browser|are you a robot|sign in to linkedin|join linkedin|log in to view|captcha|403 forbidden|verify you are human|pardon our interruption)\b/i.test(sample);
};

const stripRelatedSections = (text) => {
    const s = String(text || '');
    const markers = [
        /\b(?:similar\s+reads|related\s+(?:articles|posts|stories|experiences|reads|content))\b/i,
        /\b(?:recommended\s+(?:for\s+you|articles|posts|reads|stories))\b/i,
        /\b(?:more\s+from\s+(?:medium|this\s+author|[a-z0-9.\s]{2,28}))\b/i,
        /\b(?:read\s+next|trending\s+now|popular\s+articles|leave\s+a\s+(?:reply|comment)|article\s+tags\s*:|also\s+read\s*:)\b/i
    ];
    let cutIdx = s.length;
    for (const rx of markers) {
        const m = s.match(rx);
        if (m && m.index >= 250 && m.index < cutIdx) cutIdx = m.index;
    }
    return s.slice(0, cutIdx).trim();
};

const extractBestArticleHtml = (rawHtml, articleOnly = false) => {
    const cleanPre = String(rawHtml || '')
        .replace(/<!--[\s\S]*?-->/g, ' ')
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
        .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
        .replace(/<template[\s\S]*?<\/template>/gi, ' ')
        .replace(/<iframe[\s\S]*?<\/iframe>/gi, ' ');

    const pickLongest = (tag) => {
        const rx = new RegExp('<' + tag + '\\b[^>]*>([\\s\\S]*?)<\\/' + tag + '>', 'gi');
        let best = '';
        let bestLen = 0;
        for (const m of cleanPre.matchAll(rx)) {
            const len = m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().length;
            if (len > bestLen) {
                best = m[1];
                bestLen = len;
            }
        }
        return bestLen >= 180 ? best : '';
    };

    let fragment = '';
    let usedFallbackBody = false;

    if (articleOnly) {
        fragment = pickLongest('article');
        if (!fragment) {
            fragment = pickLongest('main');
            if (fragment) {
                fragment = fragment.replace(/<header\b[^>]*>[\s\S]*?<\/header>/gi, ' ');
            }
        }
        if (!fragment) {
            usedFallbackBody = true;
            const bodyMatch = cleanPre.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
            fragment = (bodyMatch ? bodyMatch[1] : cleanPre).replace(/<header\b[^>]*>[\s\S]*?<\/header>/gi, ' ');
        }
    } else {
        const bodyMatch = cleanPre.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
        fragment = bodyMatch ? bodyMatch[1] : cleanPre;
    }

    fragment = fragment
        .replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, ' ')
        .replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, ' ')
        .replace(/<aside\b[^>]*>[\s\S]*?<\/aside>/gi, ' ')
        .replace(/<form\b[^>]*>[\s\S]*?<\/form>/gi, ' ')
        .replace(/<button\b[^>]*>[\s\S]*?<\/button>/gi, ' ')
        .replace(/<select\b[^>]*>[\s\S]*?<\/select>/gi, ' ');

    return { html: fragment, usedFallbackBody };
};

const fetchWebpageText = async (url, maxChars = 5500, timeoutMs = 10000, articleOnly = false) => {
    const cleanUrl = String(url || '').trim();
    let parsed;
    try {
        parsed = new URL(cleanUrl);
    } catch {
        throw new Error('Invalid URL format.');
    }
    if (!/^https?:$/i.test(parsed.protocol)) {
        throw new Error('URL must start with http:// or https://');
    }
    if (isBlockedHost(parsed.hostname)) {
        throw new Error('Blocked internal or localhost URL.');
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const resp = await fetch(cleanUrl, {
            signal: controller.signal,
            redirect: 'follow',
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
                Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8'
            }
        });
        const raw = await resp.text();
        const titleMatch = raw.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        const h1Match = raw.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);

        const pageTitle = (getMetaContent(raw, 'og:title') || decodeHtmlEntities(titleMatch ? titleMatch[1] : ''))
            .replace(/\s+/g, ' ')
            .trim();
        const h1 = h1Match
            ? decodeHtmlEntities(h1Match[1].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
            : '';
        const metaDesc = (getMetaContent(raw, 'description') || getMetaContent(raw, 'og:description'))
            .replace(/\s+/g, ' ')
            .trim();

        const { html: fragment, usedFallbackBody } = extractBestArticleHtml(raw, articleOnly);
        let cleaned = decodeHtmlEntities(fragment.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
        if (articleOnly) cleaned = stripRelatedSections(cleaned);

        const blockedOrEmpty = isBlockedPage(pageTitle, cleaned) || cleaned.length < 120;
        const limit = Math.min(Math.max(Number(maxChars) || 5500, 1000), 14000);

        return {
            url: cleanUrl,
            status: resp.status,
            ok: resp.ok && !blockedOrEmpty,
            blockedOrEmpty,
            usedFallbackBody,
            h1: h1.slice(0, 300),
            pageTitle: pageTitle.slice(0, 300),
            metaDesc: metaDesc.slice(0, 500),
            text: cleaned.slice(0, limit),
            truncated: cleaned.length > limit
        };
    } finally {
        clearTimeout(timer);
    }
};

const getCleanUrlSlug = (url) => {
    try {
        const parsed = new URL(String(url || '').trim());
        return decodeURIComponent(parsed.pathname || '').toLowerCase().replace(/[-_/]+/g, ' ').trim();
    } catch {
        return '';
    }
};

const isNegatedContext = (str, idx) =>
    /\b(?:not|no|never|without|unlike|instead\s+of|rather\s+than|wasn['’]?t|isn['’]?t|didn['’]?t|did\s+not|aren['’]?t|non[\s-]?)\s*(?:an?\s+|the\s+|my\s+|our\s+)?$/i.test(
        str.slice(Math.max(0, idx - 34), idx)
    );

const extractRole = ({ title = '', h1 = '', url = '', fetchFailed = false }) => {
    const urlLeaf = (() => {
        try {
            const parts = decodeURIComponent(new URL(String(url || '').trim()).pathname || '').split('/').filter(Boolean);
            return (parts[parts.length - 1] || '').toLowerCase().replace(/[-_]+/g, ' ').trim();
        } catch {
            return '';
        }
    })();

    const candidates = fetchFailed
        ? [{ label: 'title', text: String(title || '') }, { label: 'url', text: urlLeaf }]
        : [
            { label: 'title', text: String(title || '') },
            { label: 'h1', text: String(h1 || '') },
            { label: 'url', text: urlLeaf }
        ];

    const rolePatterns = [
        [/\bstep\s+intern\b/i, 'STEP Intern'],
        [/\bexplore\s+intern\b/i, 'Explore Intern'],
        [/\bsummer\s+analyst\b/i, 'Summer Analyst'],
        [/\bsoftware\s+development\s+engineer\s+in\s+test\b/i, 'QA / SDET'],
        [/\b(?:qa|sdet|test(?:ing)?\s+engineer)\b/i, 'QA / SDET'],
        [/\b(?:ai\s*[/&-]?\s*ml|machine\s+learning|ai)\s+(?:engineer|developer|intern)\b/i, 'AI / ML Engineer'],
        [/\bdata\s+scien(?:tist|ce)\b/i, 'Data Scientist'],
        [/\bdata\s+analyst\b/i, 'Data Analyst'],
        [/\bdata\s+engineer\b/i, 'Data Engineer'],
        [/\bfull[\s-]?stack(?:\s+(?:engineer|developer|dev|intern))?\b/i, 'Full-Stack Engineer'],
        [/\bfront[\s-]?end(?:\s+(?:engineer|developer|dev|intern))?\b/i, 'Frontend Engineer'],
        [/\bback[\s-]?end(?:\s+(?:engineer|developer|dev|intern))?\b/i, 'Backend Engineer'],
        [/\b(?:devops|sre|site\s+reliability)\b/i, 'DevOps / SRE'],
        [/\bproduct\s+manager\b/i, 'Product Manager'],
        [/\bproduct\s+engineer\b/i, 'Product Engineer'],
        [/\bbusiness\s+analyst\b/i, 'Business Analyst'],
        [/\bsystems?\s+engineer\b/i, 'System Engineer'],
        [/\bgraduate\s+engineer\s+trainee\b/i, 'GET'],
        [/\bGET\b/, 'GET'],
        [/\bassociate\s+software\s+engineer\b/i, 'ASE'],
        [/\bASE\b/, 'ASE'],
        [/\bsde[\s-]?(?:2|ii)\b/i, 'SDE-2'],
        [/\bsde[\s-]?(?:1|i)\b/i, 'SDE-1'],
        [/\bsoftware\s+development\s+engineer\b|\bsde\b/i, 'SDE'],
        [/\bsoftware\s+(?:engineer|engineering|developer|dev)\b|\bswe\b/i, 'Software Engineer'],
        [/\bembedded(?:\s+(?:software\s+)?engineer)?\b/i, 'Embedded Engineer'],
        [/\b(?:android|ios|mobile)(?:\s+(?:engineer|developer))?\b/i, 'Mobile Engineer'],
        [/\banalyst\b/i, 'Analyst']
    ];

    const detectBaseRole = (s) => {
        for (const [rx, label] of rolePatterns) {
            const m = s.match(rx);
            if (m) return { base: label, matched: m[0] };
        }
        return { base: null, matched: null };
    };

    const internLabel = (base) => {
        if (!base) return 'Intern';
        if (/(?:intern|summer\s+analyst)$/i.test(base)) return base;
        if (base === 'Software Engineer') return 'SWE Intern';
        if (base === 'SDE' || base === 'SDE-1' || base === 'SDE-2') return 'SDE Intern';
        if (base === 'AI / ML Engineer') return 'AI / ML Intern';
        if (base === 'Data Scientist') return 'Data Science Intern';
        if (base === 'Data Analyst') return 'Data Analyst Intern';
        if (base === 'Data Engineer') return 'Data Engineer Intern';
        if (base === 'Full-Stack Engineer') return 'Full-Stack Intern';
        if (base === 'Frontend Engineer') return 'Frontend Intern';
        if (base === 'Backend Engineer') return 'Backend Intern';
        if (base === 'Product Engineer') return 'Product Intern';
        if (base === 'Product Manager') return 'PM Intern';
        if (base === 'Business Analyst') return 'Business Analyst Intern';
        if (base === 'Analyst') return 'Analyst Intern';
        if (base === 'DevOps / SRE') return 'DevOps Intern';
        if (base === 'QA / SDET') return 'QA / SDET Intern';
        if (base === 'Embedded Engineer') return 'Embedded Intern';
        if (base === 'Mobile Engineer') return 'Mobile Intern';
        return base + ' Intern';
    };

    let bestBase = null;
    let baseEv = null;
    let dualFteEv = null;
    let dualSlashEv = null;
    let internEv = null;

    const dualFteRx1 = /\b(?:intern(?:ship)?s?)(?:\s*[\/|+,&]\s*|\s+(?:and|or)\s+|\s+)(?:fte|full[\s-]?time)\b/i;
    const dualFteRx2 = /\b(?:fte|full[\s-]?time)(?:\s*[\/|+,&]\s*|\s+(?:and|or)\s+|\s+)(?:intern(?:ship)?s?)\b/i;
    const dualSlashRx = /\b(?:software\s+(?:engineer(?:ing)?|developer|dev)|swe|sde)\s*(?:\/|\||\bor\b)\s*intern(?:ship)?s?\b/i;
    const internRx = /\b(?:intern|internship|internships|co[\s-]?op|summer\s+analyst)\b/i;

    for (const src of candidates) {
        if (!src.text) continue;
        if (!bestBase) {
            const { base, matched } = detectBaseRole(src.text);
            if (base) {
                bestBase = base;
                baseEv = src.label + ': "' + String(matched).trim().slice(0, 35) + '"';
            }
        }
        if (!dualFteEv) {
            const m = src.text.match(dualFteRx1) || src.text.match(dualFteRx2);
            if (m) dualFteEv = src.label + ': "' + m[0].trim().slice(0, 35) + '"';
        }
        if (!dualSlashEv) {
            const m = src.text.match(dualSlashRx);
            if (m) dualSlashEv = src.label + ': "' + m[0].trim().slice(0, 45) + '"';
        }
        if (!internEv) {
            const m = src.text.match(internRx);
            if (m) internEv = src.label + ': "' + m[0].trim().slice(0, 30) + '"';
        }
    }

    if (dualFteEv) {
        return {
            role: internLabel(bestBase) + ' + FTE',
            evidence: baseEv && baseEv !== dualFteEv ? baseEv + ' + ' + dualFteEv : dualFteEv
        };
    }
    if (dualSlashEv) {
        const dual = (bestBase === 'SDE' || bestBase === 'SDE-1' || bestBase === 'SDE-2') ? 'SDE / Intern' : 'SWE / Intern';
        return { role: dual, evidence: dualSlashEv };
    }
    if (internEv) {
        return {
            role: internLabel(bestBase),
            evidence: baseEv && baseEv !== internEv ? baseEv + ' + ' + internEv : internEv
        };
    }
    if (bestBase) {
        return { role: bestBase, evidence: baseEv };
    }
    return { role: null, evidence: null };
};

const extractBatch = ({ title = '', h1 = '', bodyLead = '', fetchFailed = false }) => {
    const scanSources = fetchFailed
        ? [{ label: 'title', text: String(title || '') }]
        : [
            { label: 'title', text: String(title || '') },
            { label: 'h1', text: String(h1 || '') },
            { label: 'body', text: String(bodyLead || '') }
        ];

    const isCopyrightContext = (str, idx) =>
        /(?:©|copyright|all\s+rights\s+reserved|since|founded|established|est\.)\s*(?:\w+\s+){0,2}$/i.test(
            str.slice(Math.max(0, idx - 32), idx)
        );

    const explicitPatterns = [
        /(?:batch|class\s+of|pass(?:ing)?\s*out|graduat(?:ing|ion|e|es)?)\s*(?:of|is|for|:|–|-)?\s*(202[0-9])\b/gi,
        /\b(202[0-9])\s*(?:batch|pass(?:ing)?\s*out|grad(?:s|uates?|uating)?)\b/gi
    ];

    for (const src of scanSources) {
        if (!src.text) continue;
        for (const rx of explicitPatterns) {
            for (const m of src.text.matchAll(rx)) {
                if (isCopyrightContext(src.text, m.index)) continue;
                return { batch: m[1], evidence: src.label + ': "' + m[0].trim().slice(0, 45) + '"' };
            }
        }
    }

    const titleSources = fetchFailed
        ? [{ label: 'title', text: String(title || '') }]
        : [
            { label: 'title', text: String(title || '') },
            { label: 'h1', text: String(h1 || '') }
        ];

    const titlePatterns = [
        /\b(?:summer|winter|spring|fall|autumn|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s*['’]?(202[0-9])\b/gi,
        /\(\s*(202[0-9])(?:\s*[-–/]\s*(?:20)?2[0-9])?\s*\)/g
    ];

    for (const src of titleSources) {
        if (!src.text) continue;
        for (const rx of titlePatterns) {
            for (const m of src.text.matchAll(rx)) {
                if (isCopyrightContext(src.text, m.index)) continue;
                return { batch: m[1], evidence: src.label + ': "' + m[0].trim().slice(0, 45) + '"' };
            }
        }
    }

    return { batch: null, evidence: null };
};

const extractVerdict = ({ title = '', h1 = '', bodyLead = '', bodyTail = '', fetchFailed = false }) => {
    const combined = fetchFailed
        ? String(title || '')
        : [title, h1, bodyLead, bodyTail].join('\n');

    const verdictLine = combined.match(
        /\bverdict\s*[:\-–]\s*(not\s+selected|rejected|no\s+offer|declined|selected|offer(?:\s+received|\s+extended|\s+accepted)?|hired|pending|awaited|waitlisted|on\s+hold)\b/i
    );
    if (verdictLine) {
        const norm = normalizeVerdict(verdictLine[1]);
        if (norm) return { verdict: norm, evidence: '"' + verdictLine[0].trim().slice(0, 45) + '"' };
    }

    const strongRejected = combined.match(
        /\b(?:was\s+not\s+selected|not\s+selected|wasn['’]t\s+selected|weren['’]t\s+selected|didn['’]t\s+get\s+(?:selected|the\s+offer|an?\s+offer)|did\s+not\s+(?:make\s+it|clear|get\s+selected|get\s+the\s+offer|get\s+an?\s+offer)|got\s+rejected|was\s+rejected|rejected\s+after|received\s+(?:a\s+)?rejection|no\s+offer|offer\s+not\s+extended|ghosted\s+after)\b/i
    );
    if (strongRejected) {
        return { verdict: 'Rejected', evidence: '"' + strongRejected[0].trim().slice(0, 45) + '"' };
    }

    const strongPending = combined.match(
        /\b(?:awaiting\s+(?:the\s+)?results?|results?\s+(?:are\s+)?(?:pending|awaited)|waitlisted|decision\s+pending|still\s+waiting\s+for\s+(?:the\s+)?result)\b/i
    );
    if (strongPending) {
        return { verdict: 'Pending', evidence: '"' + strongPending[0].trim().slice(0, 45) + '"' };
    }

    const strongSelected = combined.match(
        /\b(?:i\s+(?:was|got)\s+selected|finally\s+selected|got\s+(?:the\s+|an?\s+)?offer|received\s+(?:the\s+|an?\s+)?offer|offered\s+the\s+(?:role|position|internship|job)|accepted\s+the\s+offer|offer\s+extended\s+to\s+me|bagged\s+(?:the\s+|an?\s+)?offer|cracked\s+(?:the\s+)?interview)\b/i
    );
    if (strongSelected) {
        return { verdict: 'Selected', evidence: '"' + strongSelected[0].trim().slice(0, 45) + '"' };
    }

    return { verdict: null, evidence: null };
};

const analyzeExperienceSignals = ({
    url = '',
    title = '',
    h1 = '',
    pageTitle = '',
    metaDesc = '',
    text = '',
    fetchFailed = false,
    usedFallbackBody = false
}) => {
    const urlSlug = getCleanUrlSlug(url);
    const headline = (String(title || '') + ' ' + (fetchFailed ? '' : String(h1 || ''))).toLowerCase().trim();
    const metaText = fetchFailed ? '' : (String(pageTitle || '') + ' ' + String(metaDesc || '')).toLowerCase().trim();
    const fullBody = fetchFailed ? '' : String(text || '');
    const bodyLead = fullBody.slice(0, 4000).toLowerCase();
    const bodyTail = fullBody.length > 4000 ? fullBody.slice(4000, 12000).toLowerCase() : '';

    const buckets = [
        {
            label: 'On-Campus',
            patterns: [
                /\bon[\s-]?campus\b/g,
                /\boncampus\b/g,
                /\bcampus\s+(?:placement|drive|recruitment|selection)\b/g,
                /\b(?:visited|came\s+to)\s+(?:our|my|the)\s+(?:campus|college|university)\b/g,
                /\b(?:college|university)\s+(?:placement|drive)\b/g,
                /\bplacement\s+cell\b/g,
                /\btraining\s+and\s+placement\b/g,
                /\btpo\s+(?:cell|team|office|coordinator|mail|email)\b/g,
                /\bpool\s+campus\b/g
            ]
        },
        {
            label: 'Referral',
            patterns: [
                /\b(?:via|through|with|got|using|from)\s+(?:a\s+|an\s+|my\s+)?referral\b/g,
                /\breferred\s+by\b/g,
                /\bemployee\s+referral\b/g
            ]
        },
        {
            label: 'Off-Campus',
            patterns: [
                /\boff[\s-]?campus\b/g,
                /\boffcampus\b/g,
                /\bapplied\s+(?:directly|online|through\s+(?:the\s+)?careers|via\s+(?:the\s+)?careers|on\s+(?:the\s+)?careers)\b/g,
                /\bdirect(?:ly)?\s+appli(?:ed|cation)\b/g,
                /\bcold\s+(?:email|dm|message|outreach)\b/g,
                /\bwalk[\s-]?in\s+(?:drive|interview)\b/g,
                /\bopen[\s-]?to[\s-]?all\s+colleges\b/g,
                /\bnational[\s-]?level\s+(?:hiring|challenge|contest|hackathon)\b/g
            ]
        }
    ];

    const scores = {};
    const strongHits = {};
    const topEvidence = {};

    const scoreRegion = (srcText, regionName, ptsPerPattern, cap) => {
        if (!srcText) return {};
        const out = {};
        for (const b of buckets) {
            let regionPts = 0;
            for (const rx of b.patterns) {
                let hit = false;
                for (const m of srcText.matchAll(rx)) {
                    if (isNegatedContext(srcText, m.index)) continue;
                    hit = true;
                    if (!topEvidence[b.label]) {
                        const snippet = srcText
                            .slice(Math.max(0, m.index - 12), Math.min(srcText.length, m.index + m[0].length + 18))
                            .trim()
                            .slice(0, 45);
                        topEvidence[b.label] = regionName + ': "' + snippet + '"';
                    }
                    break;
                }
                if (hit) regionPts += ptsPerPattern;
            }
            out[b.label] = Math.min(regionPts, cap);
        }
        return out;
    };

    const urlPts = scoreRegion(urlSlug, 'url', 5, 5);
    const headPts = scoreRegion(headline, 'title', 5, 5);
    const metaPts = scoreRegion(metaText, 'meta', 3, 3);
    const leadPts = scoreRegion(bodyLead, 'body', usedFallbackBody ? 2 : 3, usedFallbackBody ? 4 : 6);
    const tailPts = scoreRegion(bodyTail, 'tail', 1, 2);

    for (const b of buckets) {
        scores[b.label] =
            (urlPts[b.label] || 0) +
            (headPts[b.label] || 0) +
            (metaPts[b.label] || 0) +
            (leadPts[b.label] || 0) +
            (tailPts[b.label] || 0);
        strongHits[b.label] = (urlPts[b.label] || 0) + (headPts[b.label] || 0);
    }

    const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
    const topLabel = ranked[0][0];
    const topScore = ranked[0][1];
    const secondLabel = ranked[1] ? ranked[1][0] : '';
    const secondScore = ranked[1] ? ranked[1][1] : 0;

    let offerType = null;
    let offerConfidence = 'low';
    if (strongHits[topLabel] > 0 && strongHits[secondLabel] === 0) {
        offerType = topLabel;
        offerConfidence = 'high';
    } else if (topScore >= (usedFallbackBody ? 6 : 4) && topScore >= secondScore + 3) {
        offerType = topLabel;
        offerConfidence = 'medium';
    }

    const roleRes = extractRole({ title, h1, url, fetchFailed });
    const batchRes = extractBatch({ title, h1, bodyLead, fetchFailed });
    const verdictRes = extractVerdict({
        title,
        h1,
        bodyLead,
        bodyTail: fullBody.length > 4000 ? fullBody.slice(-2500).toLowerCase() : '',
        fetchFailed
    });

    return {
        offerType,
        offerConfidence,
        offerScores: scores,
        verdict: verdictRes.verdict,
        batch: batchRes.batch,
        role: roleRes.role,
        source: detectSource(url),
        evidence: {
            offerType: offerType ? topEvidence[offerType] || null : null,
            role: roleRes.evidence,
            batch: batchRes.evidence,
            verdict: verdictRes.evidence
        }
    };
};

module.exports = {
    normalizeOfferType,
    normalizeVerdict,
    cleanBatch,
    detectSource,
    normalizeSourceLabel,
    detectSourceFromText,
    fetchWebpageText,
    analyzeExperienceSignals,
    extractRole,
    extractBatch,
    extractVerdict
};
