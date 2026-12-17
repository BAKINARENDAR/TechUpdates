const INDIA_LOCATION_REGEX =
  /\b(india|bengaluru|bangalore|hyderabad|pune|mumbai|delhi|new\s*delhi|ncr|gurugram|gurgaon|noida|chennai|kolkata|ahmedabad|kochi|coimbatore|jaipur|chandigarh|mohali|indore|thiruvananthapuram|trivandrum|visakhapatnam|bhubaneswar|mysuru|mysore|nagpur|surat|vadodara|sanand|remote\s*[-–/,]?\s*india|india\s*[-–/,]?\s*remote|pan[\s-]?india)\b/i;

const ENTRY_LEVEL_REGEX =
  /\b(intern|internship|co-?op|new\s*grad|graduate|fresher|entry[\s-]?level|university\s*grad|campus|trainee|apprentice|junior|jr\.?|sde[\s-]?(?:1|i)\b|swe[\s-]?(?:1|i)\b|software\s*(?:development\s*)?engineer[\s-]?(?:1|i)\b|associate\s*(?:software|sde|swe|engineer|developer|systems|devops|qa|test|data|ai|ml|analyst|cloud|sre)|systems?\s*engineer|qa\s*engineer|quality\s*assurance|test\s*engineer|sdet|devops\s*engineer|site\s*reliability|2026|2027|2028|2029|2030)\b/i;

const SENIOR_OR_EXP_BLOCK_REGEX =
  /\b(senior|sr\.?|snr\.?|staff|principal|lead|manager|director|vp|vice\s*president|head\s*of|architect|distinguished|fellow|chief|executive|partner|sde[\s-]?(?:2|3|4|ii|iii|iv)|swe[\s-]?(?:2|3|4|ii|iii|iv)|engineer[\s-]?(?:2|3|4|ii|iii|iv)|level\s*(?:4|5|6|7)|l[4-8]\b|\biii\b|\biv\b|\bv\b|[1-9]\+?\s*(?:\+\s*)?(?:years?|yrs?)(?:\s+of)?(?:\s+(?:non-internship\s+)?(?:professional|relevant|prior|work|software|engineering|industry))?\s+experience)\b/i;

const TECH_ROLE_REGEX =
  /\b(ai\s*engineer|ai[\s/-]*ml|genai|generative\s*ai|llm|agentic|machine\s*learning|deep\s*learning|nlp|computer\s*vision|data\s*scien|data\s*engineer|data\s*analyst|analytics|software|sde|swe|developer|programmer|coder|engineer|devops|sre|site\s*reliability|cloud|infrastructure|platform|system|systems|qa|quality\s*assurance|sdet|test|testing|automation|frontend|front[\s-]?end|backend|back[\s-]?end|full[\s-]?stack|web\s*dev|android|ios|mobile|flutter|react|node|java|python|c\+\+|golang|rust|security|cyber|infosec|soc\s*analyst|network|embedded|firmware|hardware|asic|vlsi|silicon|fpga|database|dba|sap|servicenow|salesforce|oracle|it\s+(?:intern|trainee|apprentice|analyst|engineer)|technology\s+(?:intern|analyst|trainee|apprentice)|technical\s+intern|computing|blockchain|web3)\b/i;

const NON_TECH_BLOCK_REGEX =
  /\b(sales|marketing|recruiter|recruiting|talent\s*acquisition|hr|human\s*resources|finance|accounting|accountant|chartered\s*accountant|legal|counsel|attorney|lawyer|graphic\s*design|video\s*editor|content\s*writer|copywriter|social\s*media|customer\s*support|customer\s*service|bpo|telecaller|business\s*development|supply\s*chain|procurement|logistics|retail\s*ops|interior|fashion|brand\s*manager|public\s*relations|hse|chemical\s*eng|civil\s*eng|mechanical\s*sales|audit\s*intern|tax\s*intern|investigation\s*approver|clinical|pharma\s*qa)\b/i;

const SPAM_COMPANY_BLOCK_REGEX =
  /\b(outlier|remotasks|dataannotation|mercor|crossover|mindrift|telus\s*international\s*ai|appen|clickworker|lionbridge|staffing|recruiting\s*agency|manpower|randstad|adecco|kelly\s*services|teamlease|quess|internshala\s*trainings|codsoft|bharat\s*intern|prodigy\s*infotech|oasis\s*infobyte|octanet|cognifyz|technohacks|codesoft|letsgrowmore|sparks\s*foundation)\b/i;

const TARGET_BATCHES = ['2026', '2027', '2028', '2029', '2030'];

const SKILLS_LIST = [
  'Python', 'Java', 'C++', 'JavaScript', 'TypeScript', 'Go', 'Rust', 'SQL',
  'React', 'Node.js', 'Next.js', 'Express', 'MongoDB', 'PostgreSQL', 'MySQL',
  'AWS', 'Azure', 'GCP', 'Docker', 'Kubernetes', 'Linux', 'Git',
  'Machine Learning', 'Deep Learning', 'PyTorch', 'TensorFlow', 'LLM',
  'Data Structures', 'Algorithms', 'REST API', 'GraphQL', 'CI/CD', 'Selenium'
];

const decodeHtmlEntities = (str = '') =>
  String(str)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));

const htmlToCleanText = (html = '') =>
  decodeHtmlEntities(html)
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<\/(p|div|h1|h2|h3|h4|h5|h6|li|tr|section)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s.,;:•\-*]+/, '').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
    .slice(0, 4500)
    .trim();

const extractMentionedBatches = (text = '') => {
  const matches = String(text || '').match(/\b(202[0-9]|2030)\b/g) || [];
  return [...new Set(matches)].sort();
};

const getMatchedTargetBatches = (text = '') =>
  extractMentionedBatches(text).filter((b) => TARGET_BATCHES.includes(b));

const isGenuineTechEntryRole = ({ company, title, location, applyLink, descriptionText = '' }) => {
  const c = String(company || '').trim();
  const t = String(title || '').trim();
  const loc = String(location || '').trim();
  const url = String(applyLink || '').trim();
  const combined = `${t} ${descriptionText}`;

  if (!c || !t || !loc || !/^https?:\/\//i.test(url)) return false;
  if (SPAM_COMPANY_BLOCK_REGEX.test(c)) return false;
  if (!INDIA_LOCATION_REGEX.test(loc)) return false;
  if (SENIOR_OR_EXP_BLOCK_REGEX.test(combined)) return false;
  if (NON_TECH_BLOCK_REGEX.test(t)) return false;
  if (!ENTRY_LEVEL_REGEX.test(t)) return false;
  if (!TECH_ROLE_REGEX.test(t)) return false;

  const mentionedBatches = extractMentionedBatches(combined);
  if (mentionedBatches.length > 0) {
    const matchedTargets = mentionedBatches.filter((b) => TARGET_BATCHES.includes(b));
    if (matchedTargets.length === 0) return false;
  }

  return true;
};

const extractCompensation = (text = '') => {
  const clean = String(text || '');
  const stipendMatch = clean.match(
    /(?:₹|rs\.?|inr|\$)\s*[\d,]+(?:\.\d+)?(?:\s*(?:k|lpa))?(?:\s*[-–to]+\s*(?:₹|rs\.?|inr|\$)?\s*[\d,]+(?:\.\d+)?(?:\s*(?:k|lpa))?)?\s*(?:\/?\s*(?:month|mo|pm|per\s*month|hour|hr)|lpa)?/i
  );
  const ctcMatch = clean.match(
    /(?:₹|rs\.?|inr)?\s*\d+(?:\.\d+)?(?:\s*[-–to]+\s*\d+(?:\.\d+)?)?\s*lpa/i
  );

  return {
    stipend: stipendMatch ? stipendMatch[0].trim() : null,
    ctc: ctcMatch ? ctcMatch[0].trim() : null
  };
};

const extractSkills = (text = '') => {
  const lower = String(text || '').toLowerCase();
  const found = [];
  for (const skill of SKILLS_LIST) {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rx = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i');
    if (rx.test(lower)) found.push(skill);
    if (found.length >= 6) break;
  }
  return found;
};

const extractEligibilityNotes = (text = '') => {
  const lines = String(text || '')
    .split(/\r?\n/)
    .map((l) => l.replace(/^[\s.,;:•\-*]+/, '').trim())
    .filter((l) => l.length > 12 && l.length < 180);

  const notes = [];
  for (const line of lines) {
    if (
      /\b(b\.?tech|b\.?e\.?|m\.?tech|mca|computer\s*science|information\s*technology|electronics|electrical|cgpa|gpa|graduat|enrolled|pursuing|currently\s+in\s+a)\b/i.test(
        line
      )
    ) {
      notes.push(line);
      if (notes.length >= 2) break;
    }
  }
  return notes;
};

const buildCleanContent = ({ company, title, location, descriptionText }) => {
  const rawLines = String(descriptionText || '')
    .split(/\r?\n/)
    .map((l) => l.replace(/^[\s.,;:•\-*]+/, '').trim())
    .filter(
      (l) =>
        l.length > 25 &&
        !/official\s+.*\s+career\s+portal\s+opening|equal\s*opportunity|accommodation|eeo|privacy\s*policy|cookie/i.test(
          l
        )
    );

  const overview =
    rawLines.find((l) => l.length > 55 && l.length < 360) ||
    `${title} role at ${company} (${location}).`;

  const bullets = rawLines
    .filter((l) => l !== overview && l.length > 20 && l.length < 210)
    .slice(0, 4);

  const isIntern = /\b(intern|internship|co-?op|trainee|apprentice)\b/i.test(title);
  const matchedBatches = getMatchedTargetBatches(`${title} ${descriptionText}`);
  const batchText = matchedBatches.length ? matchedBatches.join(', ') : 'Not specified in JD';
  const skills = extractSkills(`${title} ${descriptionText}`);
  const { stipend, ctc } = extractCompensation(descriptionText);
  const eligibilityNotes = extractEligibilityNotes(descriptionText);

  const sections = [];
  sections.push(`Job Description\n${overview}`);

  if (bullets.length) {
    sections.push(`Key Responsibilities\n${bullets.map((b) => `• ${b}`).join('\n')}`);
  }

  const reqLines = [
    `Eligible Batches: ${batchText}`,
    `Role Type: ${isIntern ? 'Internship' : 'Entry-Level Role'}`
  ];
  if (stipend) reqLines.push(`Stipend / Pay: ${stipend}`);
  if (ctc) reqLines.push(`CTC: ${ctc}`);
  if (skills.length) reqLines.push(`Skills: ${skills.join(', ')}`);
  for (const note of eligibilityNotes) {
    reqLines.push(`Note: ${note}`);
  }

  sections.push(`Requirements\n${reqLines.join('\n')}`);

  return sections.join('\n\n');
};

module.exports = {
  htmlToCleanText,
  isGenuineTechEntryRole,
  extractCompensation,
  getMatchedTargetBatches,
  buildCleanContent
};
