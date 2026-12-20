module.exports = [
  {
    slug: "how-to-apply-early-off-campus-internships",
    title: "How Off-Campus Internship Shortlisting Works (And How to Apply Early)",
    summary: "Why portal timing matters, how to verify official ATS links, and a simple checklist before you hit submit.",
    description: "Practical guide to off-campus engineering internship applications in India, verifying official career portals, ATS domains, and submitting clean applications early.",
    category: "Applications",
    readTime: "5 min read",
    publishedAt: "2026-12-20",
    updatedAt: "2026-12-20",
    displayDate: "December 20, 2026",
    sections: [
      {
        id: "why-timing-matters",
        heading: "Why applying in the first 24–48 hours matters",
        paragraphs: [
          "Most engineering internships and entry-level roles receive far more applications than recruiters can read manually. Teams often start screening resumes in batches as they arrive, and popular openings sometimes close early once the interview pipeline is full—even if the form originally showed a later deadline.",
          "Applying early does not override weak fundamentals, but waiting four or five days on a well-known company often means competing after Online Assessment (OA) invites for the first batch have already gone out."
        ],
        bullets: [
          "Check official career portals once a day rather than relying solely on reshared social posts that may already be days old.",
          "Keep a saved resume PDF ready so you do not lose half a day reformatting before applying.",
          "Prioritize roles that clearly match your graduation year and core stack instead of mass-applying to mismatched titles."
        ]
      },
      {
        id: "verify-official-portal",
        heading: "Verifying official career portals and ATS links",
        paragraphs: [
          "Before entering personal information or uploading a resume, check the address bar. Legitimate companies host listings on their own domain (such as careers.company.com) or on established Applicant Tracking Systems (ATS) rather than random file-sharing links or paid forms."
        ],
        bullets: [
          "Common legitimate ATS hosts include Workday (myworkdayjobs.com), Greenhouse (boards.greenhouse.io or job-boards.greenhouse.io), Lever (jobs.lever.co), SmartRecruiters (jobs.smartrecruiters.com), Ashby (jobs.ashbyhq.com), and iCIMS.",
          "Walk away if a listing asks for a registration fee, training deposit, security payment, or mandatory paid course to apply or receive an internship certificate.",
          "Check the exact job title, location, and batch eligibility on the employer's page—summaries elsewhere can lag behind updates made by the recruiter."
        ]
      },
      {
        id: "clean-submission",
        heading: "Avoiding form and ATS mistakes during submission",
        paragraphs: [
          "Many candidates accidentally filter themselves out on basic form fields before anyone reviews their projects or GitHub. Slow down for two minutes on the required questions."
        ],
        bullets: [
          "Match your graduation month and year exactly to your degree transcript—do not round up or down to squeeze into an ineligible cohort.",
          "Verify uploaded filenames (for example, FirstName_LastName_Resume.pdf) and confirm selectable text works instead of uploading a scanned image PDF.",
          "Double-check GitHub, LinkedIn, and portfolio links in an incognito tab to be sure repositories and pages are public.",
          "Keep one consistent email address across every application so OA links and recruiter follow-ups do not split across accounts."
        ]
      },
      {
        id: "tracking-applications",
        heading: "Tracking roles without losing momentum",
        paragraphs: [
          "After clicking submit, log the company, role title, portal link or requisition ID, date applied, and status in a plain spreadsheet. External career portals often stay silent for weeks, so tracking helps you avoid duplicate submissions and spot which role types actually convert into OAs."
        ],
        bullets: [
          "Move straight back to interview prep after submitting—checking portal status every hour changes nothing.",
          "If you do receive an OA link, read the deadline carefully and attempt it early enough to avoid last-minute network or browser glitches.",
          "Use internal referral messages selectively only for roles where your resume matches the core requirements and include the exact role link or ID."
        ],
        cta: {
          label: "Browse live openings",
          href: "/"
        }
      }
    ]
  },
  {
    slug: "online-assessment-preparation-guide",
    title: "Online Assessment (OA) Strategy for Software Engineering Interns",
    summary: "How to structure DSA practice, manage a 60–90 minute coding test, and catch edge cases that fail hidden tests.",
    description: "Step-by-step preparation guide for software engineering Online Assessments (OAs), covering priority DSA patterns, time splits, and debugging hidden test cases.",
    category: "Assessments",
    readTime: "6 min read",
    publishedAt: "2026-12-20",
    updatedAt: "2026-12-20",
    displayDate: "December 20, 2026",
    sections: [
      {
        id: "oa-format",
        heading: "What typical software engineering OAs look like",
        paragraphs: [
          "Online Assessments act as the main technical filter for intern and fresher drives. Formats vary by company, but most tests combine one or more timed coding problems with either multiple-choice questions (SQL, OOP, DBMS, basic OS/networks, or output tracing), debugging snippets, or short quantitative aptitude sections.",
          "Passing usually comes down to two things: solving standard patterns reliably without hints, and avoiding avoidable implementation bugs under a ticking clock."
        ]
      },
      {
        id: "priority-patterns",
        heading: "DSA patterns worth prioritizing first",
        paragraphs: [
          "Randomly solving problems in numerical order wastes time when an OA window is only a few weeks away. Group practice by recurring problem-solving patterns so you recognize the underlying template within the first two minutes of reading a prompt."
        ],
        bullets: [
          "Arrays, hashing, and prefix sums: subarrays summing to K, frequency counting, and difference arrays for range updates.",
          "Two pointers and sliding window: variable-size windows for shortest/longest valid substring or subarray problems.",
          "Binary search on answer: minimizing a maximum value or maximizing a minimum value when a feasibility check is monotonic.",
          "Stacks, queues, and heaps: monotonic stack for next greater element, interval merging, and top-K scheduling.",
          "Trees and graphs: BFS for unweighted shortest paths, DFS/topological sort for dependencies, Union-Find (DSU), and Dijkstra for weighted graphs.",
          "Greedy and dynamic programming: activity selection, sorting by end time, 1D/2D knapsack variants, and subsequence DP."
        ],
        cta: {
          label: "Practice patterns on Prep Hub",
          href: "/prep"
        }
      },
      {
        id: "time-split",
        heading: "Managing a 60–90 minute coding round",
        paragraphs: [
          "Spending 50 minutes stuck on the hardest problem while leaving an easier problem untouched is one of the most common reasons strong coders miss cutoffs."
        ],
        bullets: [
          "First 5 minutes: skim every problem and check constraints (n <= 100 hints at O(n^3) or DP; n <= 10^5 requires O(n) or O(n log n); n <= 20 often hints at bitmask or backtracking).",
          "Next block: implement the easiest guaranteed solve first and submit clean passing code before jumping to the harder problem.",
          "When stuck past 15 minutes with zero progress, write a correct brute-force solution if time allows to capture partial test cases, then optimize the bottleneck.",
          "Reserve the last 5–8 minutes to re-read your submitted code, check return types, and confirm you did not leave debug print statements behind."
        ]
      },
      {
        id: "hidden-edge-cases",
        heading: "Edge cases that quietly break hidden test cases",
        paragraphs: [
          "Passing sample cases only confirms your logic handles basic formatting. Hidden suites almost always target extreme constraints and boundary inputs."
        ],
        bullets: [
          "Integer overflow: sums or products over 10^9 require 64-bit types (long long in C++, long in Java) and careful modular arithmetic.",
          "Boundary sizes: empty arrays, single-element inputs, all identical values, strictly decreasing inputs, and disconnected graphs.",
          "Indexing mistakes: double-check whether node labels or query indices are 0-based or 1-based.",
          "Time and memory limits: avoid string concatenation inside tight loops, pass large containers by reference in C++, and watch recursion depth limits on large trees."
        ],
        cta: {
          label: "Explore company-wise OA index",
          href: "/oa"
        }
      }
    ]
  },
  {
    slug: "resume-checklist-engineering-interns",
    title: "Single-Page Resume Checklist for Engineering Internships & Freshers",
    summary: "Clean formatting rules, how to write stronger project bullets, and mistakes that quietly get student resumes skipped.",
    description: "Clear single-page resume checklist for software engineering interns and freshers covering layout, project bullet writing, technical skills, and final checks.",
    category: "Resumes",
    readTime: "5 min read",
    publishedAt: "2026-12-20",
    updatedAt: "2026-12-20",
    displayDate: "December 20, 2026",
    sections: [
      {
        id: "layout-basics",
        heading: "Keep layout simple and single-page",
        paragraphs: [
          "For students and early-career engineers without multiple years of full-time roles, a clean single-page PDF is easiest for both recruiters and ATS parsers to scan quickly. Visual gimmicks like skill progress bars, two-column text boxes, or profile photos add parsing risk without helping technical evaluation."
        ],
        bullets: [
          "Use a standard single-column order: Header (links), Education, Experience (if any), Projects, Technical Skills, and Achievements.",
          "Keep readable body font sizes (10–11 pt) with clear margins so the page has breathing room instead of cramped walls of text.",
          "Export directly as a text-selectable PDF—avoid screenshots, Canva image exports, or nested tables."
        ]
      },
      {
        id: "project-bullets",
        heading: "Writing project bullets that show real engineering",
        paragraphs: [
          "Generic bullets like 'Built a web app using React and Node.js' tell an interviewer nothing about what you actually solved. Strong bullets explain the technical problem, how you built the solution, and a concrete outcome or constraint you handled."
        ],
        bullets: [
          "Start each bullet with a specific action verb (Built, Implemented, Automated, Reduced, Migrated) followed by the technical component.",
          "Name the actual engineering choices—for example, WebSockets for real-time updates, indexed SQL queries, role-based auth middleware, cron scheduling, or automated retries.",
          "Include truthful metrics only when you actually measured them (response time, test cases, users, problems solved, or manual steps removed). Never invent fake percentage improvements.",
          "Keep every project to 2–3 tight bullets with a working live demo or clean GitHub README link."
        ]
      },
      {
        id: "skills-honesty",
        heading: "Trim the Technical Skills section honestly",
        paragraphs: [
          "Treat every word in your Skills line as fair game for an interview question. Listing tools you watched one tutorial on rarely helps and can backfire fast during a technical screen."
        ],
        bullets: [
          "Group cleanly by category: Languages, Frontend/Backend, Databases, Tools/Cloud.",
          "List only languages, frameworks, and concepts you can write code in or explain clearly without notes.",
          "Skip soft-skill filler words like 'Hardworking', 'Team player', or 'Fast learner'—prove them through project work or hackathons instead."
        ]
      },
      {
        id: "final-check",
        heading: "Five-minute check before exporting",
        paragraphs: [
          "Small typos or dead links create unnecessary friction right when someone decides whether to move your profile forward."
        ],
        bullets: [
          "Click every link in the exported PDF (Email, GitHub, LinkedIn, live project demos) to confirm zero 404s or private repo warnings.",
          "Check tense consistency: past tense for finished projects, present tense only for actively maintained work.",
          "Match your file name cleanly (Name_Resume.pdf) and keep it under a reasonable size (well under 1–2 MB)."
        ],
        cta: {
          label: "Read more placement notes",
          href: "/blog"
        }
      }
    ]
  }
];
