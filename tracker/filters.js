const INTERN_RX = /\b(intern|internship|interns|co-?op)\b/i;

const INDIA_RX =
  /\b(india|bengaluru|bangalore|hyderabad|pune|mumbai|chennai|noida|gurgaon|gurugram|delhi|ncr|kolkata|ahmedabad|kochi|cochin|indore|jaipur|chandigarh|trivandrum|thiruvananthapuram|coimbatore|nagpur|mysore|mysuru|visakhapatnam|vizag|mohali|bhopal|lucknow|bhubaneswar|surat|vadodara|mangalore|mangaluru|thane|navi mumbai|secunderabad|madhapur|hitech city|whitefield|blr|hyd)\b/i;

// Strip hiring-org labels (e.g. Amazon's ", Amazon University Talent Acquisition") before block-list check
const stripRecruitingTag = (title) =>
  title
    .replace(
      /\b(?:amazon\s+)?(?:university\s+(?:talent\s+acquisition|recruiting)|campus\s+recruiting)\b/gi,
      ' '
    )
    .replace(/\s+/g, ' ')
    .trim();

// Rejected regardless of other keywords
const ALWAYS_BLOCK_RX =
  /\b(product marketing|social media|copywriter|content writer|content creator|graphic design|interior design|fashion design|video editor|animator|recruiter|recruiting|talent acquisition|human resources|university relations|campus recruiter|customer support|customer success|technical support|call center|bpo|data entry|supply chain|logistics|procurement|warehouse|accounting|accountant|audit|tax|paralegal|legal counsel|attorney|clinical|nursing|medical|pharmac\w*|wet lab|biotech|mechanical|civil|chemical|structural|industrial|hvac|administrative|executive assistant|office manager|sales intern|sales engineer\w*|pre-?sales|business development)\b/i;

// Core engineering / tech titles (passes even if team name contains e.g. "Finance Platform" or "Legal Tech")
const CORE_TECH_RX =
  /\b(software\s+(?:engineer\w*|eng\b|engg\b|develop\w*|dev\b|test\w*|qa\b|quality|security|systems?|platform|application|program\w*|intern\w*|analyst\w*)|intern(?:ship)?\s*[-–—:,/()]+\s*software|sde|swe|sdet|developer|programmer|backend|back-end|frontend|front-end|full[\s-]?stack|web dev|mobile dev|android|ios|devops|devsecops|mlops|sre|site reliability|qa|quality assurance|quality engineer\w*|test engineer\w*|software testing|automation engineer\w*|cloud engineer\w*|infrastructure engineer\w*|platform engineer\w*|systems? engineer\w*|network engineer\w*|security engineer\w*|cyber\s?security|information security|appsec|infosec|application security|embedded|firmware|application engineer\w*|integration engineer\w*|implementation engineer\w*|product solutions?|solutions? engineer\w*|technical product|product engineering|product engineer\w*|devrel|developer relations|forward deployed|member of technical staff|mts|computer science|information technology)\b/i;

// Broader tech / product titles that also need the non-tech guard check
const GENERIC_TECH_RX =
  /\b((?:technical|technology|tech|engineering|it|product|product\s+management|product\s+manager|associate\s+product|technology\s+analyst|tech\s+analyst|tpm)(?:\s+(?:summer|winter|spring|fall|20\d{2}))*\s+intern(?:ship)?|intern(?:ship)?\s*[-–—:,/()]+\s*(?:technical|technology|tech|engineering|it|product))\b/i;

const GENERIC_GUARD_BLOCK_RX =
  /\b(sales|bdr|sdr|marketing|finance|financial|legal|hr|payroll|operations|risk|compliance|policy|brand|communications|events?|community|design|ux|ui|consulting|consultant|strategy|market research|manufacturing|electrical|analog|lab|merchandising|retail|content)\b/i;

const AI_DATA_RX =
  /\b(ai\s*\/\s*ml|aiml|ai\s+intern|ml\s+intern|ai\s+engineer\w*|artificial intelligence|machine learning|ml\s+engineer\w*|genai|gen ai|llm|deep learning|nlp|computer vision|data engineer\w*|data science|data scientist)\b/i;

const normalizeTitle = (title) =>
  String(title || '')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const isIndiaLocation = (locationStr) => {
  const loc = String(locationStr || '');
  if (!loc) return false;
  return INDIA_RX.test(loc);
};

const isTechInternTitle = (title) => {
  const t = normalizeTitle(title);
  if (!t) return false;
  if (!INTERN_RX.test(t)) return false;
  if (ALWAYS_BLOCK_RX.test(stripRecruitingTag(t))) return false;

  const includeAiData = process.env.INCLUDE_AI_DATA !== 'false';
  if (CORE_TECH_RX.test(t)) return true;
  if (includeAiData && AI_DATA_RX.test(t)) return true;
  if (GENERIC_TECH_RX.test(t) && !GENERIC_GUARD_BLOCK_RX.test(t)) return true;

  return false;
};

const matchesJobFilter = (job) => {
  return isTechInternTitle(job.title) && isIndiaLocation(job.location);
};

module.exports = { isIndiaLocation, isTechInternTitle, matchesJobFilter };
