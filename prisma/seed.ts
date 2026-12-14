import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const starterCompanies = [
    {
      name: "Outlier AI",
      slug: "outlier-ai",
      website: "https://outlier.ai",
      industry: "AI & Data Training",
      headquarters: "San Francisco, CA (Remote Worldwide)",
      companySize: "1,000+ specialists",
      description:
        "Outlier connects domain experts, software engineers, writers, and researchers with flexible remote projects that train and evaluate frontier AI models.",
      referralInfo:
        "Candidates applying through an Insiders247 referral link receive priority onboarding access and referral attribution on verified account activation.",
      isVerified: true,
      atsProvider: null,
      atsSlug: null,
      linkedinSyncEnabled: false,
    },
    {
      name: "Mercor",
      slug: "mercor",
      website: "https://mercor.com",
      industry: "AI Talent & Technical Consulting",
      headquarters: "San Francisco, CA (Global Remote)",
      companySize: "500+ active experts",
      description:
        "Mercor matches vetted engineers, product designers, financial analysts, and domain specialists with high-paying remote contract and advisory roles.",
      referralInfo:
        "Direct referral link preserves your Insiders247 referral tag through the AI interview and placement workflow.",
      isVerified: true,
      atsProvider: "ashby",
      atsSlug: "mercor",
      linkedinSyncEnabled: true,
    },
    {
      name: "Toptal",
      slug: "toptal",
      website: "https://www.toptal.com",
      industry: "Freelance Talent Network",
      headquarters: "Remote / Global",
      companySize: "10,000+ freelance network",
      description:
        "Toptal is an exclusive global network of freelance software developers, designers, finance experts, and project managers working with leading enterprises.",
      referralInfo:
        "Referral partner links attribute new talent signups and qualifying first client engagements.",
      isVerified: true,
      atsProvider: null,
      atsSlug: null,
      linkedinSyncEnabled: false,
    },
    {
      name: "Alignerr",
      slug: "alignerr",
      website: "https://www.alignerr.com",
      industry: "AI Evaluation & Research",
      headquarters: "Remote / United States",
      companySize: "500–2,000 contributors",
      description:
        "Alignerr recruits bilingual writers, STEM specialists, and software developers for paid rubric creation, reasoning benchmarks, and multimodal evaluation.",
      referralInfo:
        "Includes verified referral tracking for qualified technical and language contributors.",
      isVerified: true,
      atsProvider: null,
      atsSlug: null,
      linkedinSyncEnabled: false,
    },
    {
      name: "Contra",
      slug: "contra",
      website: "https://contra.com",
      industry: "Independent Freelance Marketplace",
      headquarters: "Remote / Global",
      companySize: "100,000+ independents",
      description:
        "Contra empowers independent designers, marketers, engineers, and fractional operators to land commission-free freelance contracts with startups and global brands.",
      referralInfo:
        "Referral signups unlock featured portfolio onboarding and referral partner credit.",
      isVerified: true,
      atsProvider: null,
      atsSlug: null,
      linkedinSyncEnabled: false,
    },
    {
      name: "Deel Talent & Partner Network",
      slug: "deel-partner-network",
      website: "https://www.deel.com",
      industry: "Global HR, Finance & Operations",
      headquarters: "San Francisco, CA (150+ Countries)",
      companySize: "3,000+ employees",
      description:
        "Deel powers global hiring, payroll, and contractor compliance across 150+ countries, offering remote consulting and partner referral opportunities.",
      referralInfo:
        "Partner referral links carry attribution across demo requests, contractor onboarding, and partner programs.",
      isVerified: true,
      atsProvider: null,
      atsSlug: null,
      linkedinSyncEnabled: false,
    },
    // Verified public ATS companies for the 10-Company Auto-Fetch Watchlist
    {
      name: "Stripe",
      slug: "stripe",
      website: "https://stripe.com",
      logoUrl: "https://www.google.com/s2/favicons?domain=stripe.com&sz=128",
      industry: "Fintech & Payments Infrastructure",
      headquarters: "San Francisco, CA & Dublin",
      companySize: "8,000+ employees",
      description:
        "Stripe builds economic infrastructure for the internet, powering payments, billing, and financial tooling for millions of businesses globally.",
      referralInfo:
        "Add your employee or partner referral link in Admin after importing open roles.",
      isVerified: true,
      atsProvider: "greenhouse",
      atsSlug: "stripe",
      linkedinSyncEnabled: true,
    },
    {
      name: "Anthropic",
      slug: "anthropic",
      website: "https://www.anthropic.com",
      logoUrl: "https://www.google.com/s2/favicons?domain=anthropic.com&sz=128",
      industry: "AI Safety & Frontier Models",
      headquarters: "San Francisco, CA",
      companySize: "1,000+ employees",
      description:
        "Anthropic is an AI safety and research company building reliable, interpretable, and steerable AI systems including Claude.",
      referralInfo: "Attach your referral link before publishing imported roles.",
      isVerified: true,
      atsProvider: "greenhouse",
      atsSlug: "anthropic",
      linkedinSyncEnabled: true,
    },
    {
      name: "Vercel",
      slug: "vercel",
      website: "https://vercel.com",
      logoUrl: "https://www.google.com/s2/favicons?domain=vercel.com&sz=128",
      industry: "Cloud & Frontend Infrastructure",
      headquarters: "San Francisco, CA (Remote)",
      companySize: "500+ employees",
      description:
        "Vercel is the Frontend Cloud behind Next.js, enabling engineering teams to develop, preview, and ship high-performance web applications.",
      referralInfo: "Attach your referral link in Admin before activating jobs.",
      isVerified: true,
      atsProvider: "greenhouse",
      atsSlug: "vercel",
      linkedinSyncEnabled: true,
    },
    {
      name: "Scale AI",
      slug: "scale-ai",
      website: "https://scale.com",
      logoUrl: "https://www.google.com/s2/favicons?domain=scale.com&sz=128",
      industry: "AI Data & Evaluation Infrastructure",
      headquarters: "San Francisco, CA",
      companySize: "1,000+ employees",
      description:
        "Scale AI accelerates AI development by delivering high-quality training data, model evaluation, and enterprise AI tooling.",
      referralInfo: "Attach your referral link in Admin before turning ON.",
      isVerified: true,
      atsProvider: "greenhouse",
      atsSlug: "scaleai",
      linkedinSyncEnabled: true,
    },
    {
      name: "OpenAI",
      slug: "openai",
      website: "https://openai.com",
      logoUrl: "https://www.google.com/s2/favicons?domain=openai.com&sz=128",
      industry: "Artificial Intelligence Research",
      headquarters: "San Francisco, CA",
      companySize: "2,000+ employees",
      description:
        "OpenAI is an AI research and deployment organization focused on building safe, broadly beneficial artificial general intelligence.",
      referralInfo: "Attach your referral link in Admin before turning ON.",
      isVerified: true,
      atsProvider: "ashby",
      atsSlug: "openai",
      linkedinSyncEnabled: true,
    },
    {
      name: "Linear",
      slug: "linear",
      website: "https://linear.app",
      logoUrl: "https://www.google.com/s2/favicons?domain=linear.app&sz=128",
      industry: "Product & Developer Software",
      headquarters: "Remote / San Francisco, CA",
      companySize: "100+ employees",
      description:
        "Linear builds purpose-built software for modern product development, issue tracking, and engineering workflows.",
      referralInfo: "Attach your referral link in Admin before turning ON.",
      isVerified: true,
      atsProvider: "ashby",
      atsSlug: "linear",
      linkedinSyncEnabled: true,
    },
    {
      name: "Figma",
      slug: "figma",
      website: "https://www.figma.com",
      logoUrl: "https://www.google.com/s2/favicons?domain=figma.com&sz=128",
      industry: "Collaborative Design & Software",
      headquarters: "San Francisco, CA",
      companySize: "1,500+ employees",
      description:
        "Figma is the collaborative interface design platform used by product teams worldwide to design, prototype, and ship software.",
      referralInfo: "Attach your referral link in Admin before turning ON.",
      isVerified: true,
      atsProvider: "greenhouse",
      atsSlug: "figma",
      linkedinSyncEnabled: true,
    },
    {
      name: "Notion",
      slug: "notion",
      website: "https://www.notion.so",
      logoUrl: "https://www.google.com/s2/favicons?domain=notion.so&sz=128",
      industry: "Productivity & Connected Workspaces",
      headquarters: "San Francisco, CA",
      companySize: "800+ employees",
      description:
        "Notion blends docs, wikis, projects, and AI into a single connected workspace for individuals and global teams.",
      referralInfo: "Attach your referral link in Admin before turning ON.",
      isVerified: true,
      atsProvider: "ashby",
      atsSlug: "notion",
      linkedinSyncEnabled: true,
    },
    {
      name: "Airbnb",
      slug: "airbnb",
      website: "https://www.airbnb.com",
      logoUrl: "https://www.google.com/s2/favicons?domain=airbnb.com&sz=128",
      industry: "Global Travel & Marketplace",
      headquarters: "San Francisco, CA (Live & Work Anywhere)",
      companySize: "6,000+ employees",
      description:
        "Airbnb connects millions of hosts and travelers worldwide with flexible remote-friendly engineering, design, and operations roles.",
      referralInfo: "Attach your referral link in Admin before turning ON.",
      isVerified: true,
      atsProvider: "greenhouse",
      atsSlug: "airbnb",
      linkedinSyncEnabled: true,
    },
  ];

  const bySlug: Record<string, { id: string }> = {};
  for (const c of starterCompanies) {
    const existing = await prisma.company.findUnique({ where: { slug: c.slug } });
    if (existing) {
      const updated = await prisma.company.update({
        where: { id: existing.id },
        data: {
          atsProvider: existing.atsProvider ?? c.atsProvider,
          atsSlug: existing.atsSlug ?? c.atsSlug,
          logoUrl: existing.logoUrl ?? c.logoUrl ?? null,
        },
      });
      bySlug[c.slug] = updated;
    } else {
      const created = await prisma.company.create({ data: c });
      bySlug[c.slug] = created;
    }
  }

  const existingJobs = await prisma.job.count();
  if (existingJobs > 0) {
    console.log(
      `Upserted ${starterCompanies.length} companies. Existing ${existingJobs} jobs preserved.`
    );
    return;
  }

  const jobs = [
    {
      slug: "senior-coding-ai-evaluator-outlier",
      title: "Software Engineer — AI Code Evaluation & Training",
      companyId: bySlug["outlier-ai"].id,
      referralUrl: "https://app.outlier.ai/expert/opportunities?referralCode=INSIDERS247",
      sourceUrl: "https://outlier.ai",
      summary:
        "Evaluate, debug, and author production-grade code solutions across Python, TypeScript, and Go to improve reasoning models on a flexible weekly schedule.",
      description: `### Role Overview
Work remotely on your own schedule reviewing AI-generated code, writing unit tests, and crafting clear technical explanations for complex engineering prompts.

### What You Will Do
- Review and rank model responses across algorithms, backend APIs, and frontend architecture
- Write clean, deterministic test suites and catch subtle edge-case bugs
- Document reasoning steps and rubric compliance clearly

### Qualifications
- 2+ years of hands-on experience in Python, TypeScript, Java, Go, or C++
- Strong debugging skills and clear written English communication
- Reliable internet connection and ability to commit 10–30 flexible hours/week`,
      category: "Software & Engineering",
      jobType: "Freelance",
      workplaceType: "Remote",
      location: "Worldwide (US, UK, India, Canada, EU)",
      languages: "English",
      compensation: "$30 – $55/hr",
      referralReward: "Priority referral link + onboarding bonus eligible",
      skillsJson: JSON.stringify(["TypeScript", "Python", "Code Review", "Unit Testing", "AI Evaluation"]),
      isFeatured: true,
      isActive: true,
    },
    {
      slug: "fullstack-product-engineer-contract-mercor",
      title: "Full-Stack Product Engineer (Contract / Remote)",
      companyId: bySlug["mercor"].id,
      referralUrl: "https://work.mercor.com/?referralCode=insiders247",
      sourceUrl: "https://mercor.com",
      summary:
        "Partner with fast-growing US AI startups on 20–40 hr/week remote contracts building Next.js, Postgres, and LLM-powered workflows.",
      description: `### Role Overview
Mercor places senior full-stack engineers directly with venture-backed product teams on flexible multi-month remote contracts.

### Responsibilities
- Architect and ship end-to-end features in React, Next.js, Node.js, and PostgreSQL
- Collaborate async with product leads on rapid iteration cycles
- Optimize query performance, API reliability, and user experience

### Requirements
- Proven production portfolio in TypeScript/React and relational databases
- Completed 20-minute async technical screening`,
      category: "Software & Engineering",
      jobType: "Contract",
      workplaceType: "Remote",
      location: "Global Remote",
      languages: "English",
      compensation: "$50 – $95/hr",
      referralReward: "Direct referral fast-track",
      skillsJson: JSON.stringify(["Next.js", "TypeScript", "PostgreSQL", "System Design"]),
      isFeatured: true,
      isActive: true,
    },
    {
      slug: "senior-ui-ux-product-designer-contra",
      title: "Freelance Product & Brand Designer",
      companyId: bySlug["contra"].id,
      referralUrl: "https://contra.com/discover?ref=insiders247",
      sourceUrl: "https://contra.com",
      summary:
        "Take on commission-free freelance product design, design systems, and SaaS landing page projects with verified global clients.",
      description: `### Role Overview
Join Contra's independent designer network to pitch and deliver high-impact SaaS UI/UX projects with zero platform commission fees.

### Scope of Work
- Design responsive web apps, SaaS dashboards, and conversion-focused marketing sites
- Deliver clean Figma component libraries and developer handoff specs
- Set your own project or hourly rates`,
      category: "Design & Creative",
      jobType: "Freelance",
      workplaceType: "Remote",
      location: "Worldwide",
      languages: "English",
      compensation: "$45 – $110/hr",
      referralReward: "Insiders247 creator referral credit",
      skillsJson: JSON.stringify(["Figma", "UI/UX Design", "Design Systems", "SaaS"]),
      isFeatured: true,
      isActive: true,
    },
    {
      slug: "bilingual-specialist-ai-writing-alignerr",
      title: "Bilingual Writer & Reasoning Specialist (Hindi / Spanish / English)",
      companyId: bySlug["alignerr"].id,
      referralUrl: "https://app.alignerr.com/signin?ref=insiders247",
      sourceUrl: "https://www.alignerr.com",
      summary:
        "Craft nuanced prompts, evaluate translation accuracy, and grade factual reasoning across English and regional languages.",
      description: `### Role Overview
Help improve multilingual fluency and cultural accuracy for enterprise language models on a flexible project-by-project basis.

### Key Tasks
- Author high-quality instructional prompts and gold-standard rewrites
- Audit responses for grammar, tone, hallucination, and instruction following
- Flexible remote hours with weekly payouts`,
      category: "Writing & Content",
      jobType: "Part-Time",
      workplaceType: "Remote",
      location: "India, LATAM, Europe, US",
      languages: "English, Hindi, Spanish",
      compensation: "$20 – $40/hr",
      referralReward: "Referred contributor attribution",
      skillsJson: JSON.stringify(["Technical Writing", "Translation", "Editing", "AI Rubrics"]),
      isFeatured: false,
      isActive: true,
    },
    {
      slug: "freelance-growth-performance-marketer-toptal",
      title: "Freelance Growth & Performance Marketing Consultant",
      companyId: bySlug["toptal"].id,
      referralUrl: "https://www.toptal.com/talent/apply?referral=insiders247",
      sourceUrl: "https://www.toptal.com",
      summary:
        "Lead paid acquisition, SEO content funnels, and B2B lifecycle growth engagements for enterprise and Series A–C clients.",
      description: `### Role Overview
Work directly with founders and CMOs as an embedded freelance growth consultant through Toptal's global talent network.

### Ideal Background
- 4+ years scaling B2B SaaS or marketplace acquisition channels
- Hands-on ownership of analytics, attribution, and conversion experiments`,
      category: "Marketing & Growth",
      jobType: "Contract",
      workplaceType: "Remote",
      location: "North America, Europe, APAC",
      languages: "English",
      compensation: "$65 – $120/hr",
      referralReward: "Toptal talent referral bonus eligible",
      skillsJson: JSON.stringify(["Growth Marketing", "SEO", "Paid Ads", "Analytics"]),
      isFeatured: false,
      isActive: true,
    },
    {
      slug: "fractional-finance-ops-advisor-toptal",
      title: "Fractional Finance & FP&A Consultant",
      companyId: bySlug["toptal"].id,
      referralUrl: "https://www.toptal.com/finance?referral=insiders247",
      sourceUrl: "https://www.toptal.com",
      summary:
        "Deliver financial modeling, fundraising prep, and unit-economics reviews remotely for venture-backed startups.",
      description: `### Role Overview
Support high-growth companies on flexible part-time engagements covering board reporting, cash-flow forecasting, and strategic modeling.

### Qualifications
- Background in investment banking, FP&A, or startup CFO advisory
- Advanced Excel / financial modeling proficiency`,
      category: "Finance & Consulting",
      jobType: "Contract",
      workplaceType: "Remote",
      location: "Worldwide",
      languages: "English",
      compensation: "$75 – $140/hr",
      referralReward: "Qualified partner referral",
      skillsJson: JSON.stringify(["Financial Modeling", "FP&A", "SaaS Metrics", "Advisory"]),
      isFeatured: false,
      isActive: true,
    },
    {
      slug: "global-hr-partner-referral-program-deel",
      title: "Global Payroll & Contractor Referral Partner Program",
      companyId: bySlug["deel-partner-network"].id,
      referralUrl: "https://www.deel.com/partners?ref=insiders247",
      sourceUrl: "https://www.deel.com",
      summary:
        "Earn recurring referral rewards by introducing remote-first companies and startups hiring international contractors or full-time teams.",
      description: `### Program Overview
Ideal for startup advisors, recruiters, operations consultants, and community operators who work with companies hiring across borders.

### How It Works
- Refer businesses exploring global payroll, EOR, or contractor compliance
- Track conversions through your unique partner referral attribution
- Receive cash rewards upon qualified onboarding`,
      category: "Referral Program",
      jobType: "Referral Bonus",
      workplaceType: "Remote",
      location: "Worldwide",
      languages: "English",
      compensation: "$250 – $1,000+ per referral",
      referralReward: "Partner referral commission program",
      skillsJson: JSON.stringify(["B2B Partnerships", "HR Operations", "Consulting", "Networking"]),
      isFeatured: true,
      isActive: true,
    },
    {
      slug: "stem-finance-domain-reviewer-mercor",
      title: "Domain Expert — STEM & Business Rubric Reviewer",
      companyId: bySlug["mercor"].id,
      referralUrl: "https://work.mercor.com/explore?referralCode=insiders247",
      sourceUrl: "https://mercor.com",
      summary:
        "Flexible remote project for graduates and professionals in math, physics, economics, or law to grade specialized reasoning tasks.",
      description: `### Role Overview
Contribute subject-matter expertise on flexible 10–25 hour weekly engagements reviewing complex analytical prompts.

### Requirements
- Bachelor's or Master's degree (or equivalent industry experience) in STEM, Finance, or Law
- High attention to factual precision and structured grading rubrics`,
      category: "AI & Data Training",
      jobType: "Freelance",
      workplaceType: "Remote",
      location: "Global Remote",
      languages: "English",
      compensation: "$35 – $65/hr",
      referralReward: "Insiders247 referral access",
      skillsJson: JSON.stringify(["STEM", "Research", "Data Analysis", "Rubric Grading"]),
      isFeatured: false,
      isActive: true,
    },
  ];

  for (const job of jobs) {
    await prisma.job.create({ data: job });
  }

  console.log(`Seeded ${starterCompanies.length} companies and ${jobs.length} jobs.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
