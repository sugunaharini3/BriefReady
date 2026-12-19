// Everything the rule engine knows lives here, so it can be tuned without touching logic.
// Order matters in a few places: earlier entries claim their words first.

const MONTHS =
  'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?'
const NUM_WORDS = 'a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty'

// ---------- vague wording (Unclear) ----------
// `ask` is a template; {qs} becomes the list of quoted phrases that triggered it.
export const UNCLEAR = [
  {
    cat: 'timing',
    key: 'deadline',
    pri: 'high',
    re: /\b(?:asap|a\.s\.a\.p|as soon as (?:possible|you can)|urgent(?:ly)?|quick(?:ly)?|fast(?![- ]loading)|soon|immediately|right away|at the earliest|in a hurry|short notice|quick turnaround|fast turnaround|rush(?:ed)?)\b/gi,
    title: 'How soon is “{q}”?',
    why: 'A speed word is not a date. Two people can read it as two days or two weeks.',
    ask: 'You wrote {qs}. What exact date do you need the finished work by — and is there an earlier date for a first draft?',
    short: 'Delivery date',
  },
  {
    cat: 'style',
    key: 'style',
    pri: 'medium',
    re: /\b(?:modern|clean|simple(?! to use)|minimal(?:ist(?:ic)?)?|sleek|professional|attractive|beautiful|nice(?:ly)?(?! to have)|good[- ]looking|catchy|creative|unique|stylish|elegant|premium|fancy|eye[- ]catching|aesthetic|trendy|fresh|neat|classy|luxur(?:y|ious)|cool|colou?rful|vibrant|look and feel)\b/gi,
    title: 'What “{q}” looks like',
    why: 'Visual taste is subjective. The client has not said what “{q}” means for this project.',
    ask: 'You described the look as {qs}. Can you share two or three sites or designs that feel right (and one that feels wrong)?',
    short: 'Visual style',
  },
  {
    cat: 'usability',
    key: 'usability',
    pri: 'low',
    re: /\b(?:user[- ]friendly|easy[- ]to[- ](?:use|navigate)|easy to use|intuitive|simple to use|seamless|smooth|engaging|interactive|dynamic)\b/gi,
    title: 'What “{q}” means in practice',
    why: 'Ease of use depends on who is using it and for what. It is not something that can be checked as written.',
    ask: 'You asked for it to be {qs}. Who will use it, and what is the one task they must be able to finish easily?',
    short: 'Ease of use',
  },
  {
    cat: 'quality',
    key: 'quality',
    pri: 'medium',
    re: /\b(?:high[- ]quality|best|top[- ]notch|world[- ]class|robust|powerful|advanced|latest|cutting[- ]edge|state[- ]of[- ]the[- ]art|smart|scalable|secure|reliable|optimi[sz]ed|seo[- ]friendly|fast[- ]loading|high[- ]performance|efficient)\b/gi,
    title: 'How “{q}” would be measured',
    why: '“{q}” is a goal, not a requirement someone can test against.',
    ask: 'You mentioned {qs}. What would that mean in numbers or checks — load time, number of users, a security standard, a search ranking?',
    short: 'Quality targets',
  },
  {
    cat: 'budget',
    key: 'budget',
    pri: 'high',
    re: /\b(?:cheap(?:er)?|affordable|low[- ]cost|low budget|small budget|reasonable (?:price|rate|cost|budget)|budget[- ]friendly|economical|not too expensive|flexible budget|budget is flexible|negotiable)\b/gi,
    title: 'Budget wording: “{q}”',
    why: 'Budget language without a number cannot be priced or agreed.',
    ask: 'You wrote {qs}. What is the actual figure or range you have in mind, and is it fixed?',
    short: 'Budget',
  },
  {
    cat: 'quantity',
    key: 'size',
    pri: 'high',
    re: /\b(?:a few|a couple of|a couple|several|many|multiple|various|a lot of|lots of|numerous)\s+(?:[\w-]+\s+)?[\w-]+/gi,
    title: 'How many is “{q}”?',
    why: 'The amount is described, not counted.',
    ask: 'You wrote {qs}. What exact number do you expect?',
    short: 'Quantities',
    skipIf: /^(?:some|few)\s+(?:time|more|other|of)\b/i,
  },
  {
    cat: 'open-ended',
    key: 'features',
    pri: 'high',
    re: /\b(?:etc\.?|and so on|and more|and stuff|and things|things like (?:that|this)|stuff like (?:that|this)|or something|whatever else|anything else)/gi,
    title: 'The open end of “{q}”',
    why: 'The list is left open. Nobody can tell where it stops.',
    ask: 'You ended a list with {qs}. Can you give the complete list — and mark what is a must-have versus a nice-to-have?',
    short: 'Complete feature list',
  },
  {
    cat: 'open-ended',
    key: 'features',
    pri: 'high',
    re: /\b(?:basic|standard|typical|usual|normal|common)\s+(?:features?|functionality|functions|pages?|things|stuff|setup|package)\b/gi,
    title: 'What “{q}” includes',
    why: '“Standard” depends on who is asked. It is not a list of deliverables.',
    ask: 'You mentioned {qs}. Which specific features or pages do you mean?',
    short: 'Complete feature list',
  },
  {
    cat: 'open-ended',
    key: 'features',
    pri: 'medium',
    re: /\b(?:ai[- ]powered|ai[- ]based|ai[- ]driven|with ai|using ai|use ai|ai features?|machine learning)\b/gi,
    title: 'What “{q}” should do',
    why: '“AI” names a technology, not a behaviour. The actual task is not described.',
    ask: 'You mentioned {qs}. What exactly should the AI do, with what input, and who checks its output?',
    short: 'What the AI part does',
  },
  {
    cat: 'optional',
    key: 'decision',
    pri: 'medium',
    re: /\b(?:as needed|as required|if possible|if needed|if (?:time|budget) permits|nice to have)\b/gi,
    title: '“{q}” — required or optional?',
    why: 'This wording leaves it open whether the item is part of the job or a bonus.',
    ask: 'You wrote {qs}. Is that part of the agreed work, or only if time and budget allow?',
    short: 'Required or optional',
  },
  {
    cat: 'hedging',
    key: 'decision',
    pri: 'medium',
    re: /\b(?:maybe|perhaps|possibly|probably|i think|i guess|not sure|might|kind of|sort of|we'?ll see|tbd|to be decided|will decide later|haven'?t decided|not decided|yet to decide)\b/gi,
    title: 'Is “{q}” a requirement?',
    why: 'The wording sounds undecided. It may be a wish rather than a requirement.',
    ask: 'You wrote {qs}. Is that a firm requirement, an option, or still undecided?',
    short: 'Undecided points',
  },
  {
    cat: 'reference',
    key: 'reference',
    pri: 'medium',
    re: /\b(?:[Ll]ike|[Ss]imilar to|[Ii]nspired by|[Ss]ame as|[Jj]ust like|[Cc]lone of)\s+(?:the\s+)?[A-Z][\w.]*(?:\s[A-Z][\w.]*)?/g,
    title: 'Which parts of that reference?',
    why: 'Pointing at an existing product leaves out which part to copy: look, features, or flow.',
    ask: 'You referred to {qs}. Which parts do you want — the look, specific features, the flow — and what should be different?',
    short: 'Reference product',
  },
  {
    cat: 'integration',
    key: 'integration',
    pri: 'high',
    re: /\b(?:integrat(?:e|ed|ion)s? with|connect(?:ed)? (?:to|with)|sync(?:ed)? with|link(?:ed)? (?:to|with))\s+(?:our|my|the|existing|current)\s+[\w-]+(?:\s[\w-]+)?/gi,
    title: 'What exactly to connect to',
    why: 'An existing system is named in general terms. Access, an API and the data involved are all unknown.',
    ask: 'You wrote {qs}. Which system is that, does it have an API, and who gives access?',
    short: 'Integration details',
  },
  {
    cat: 'context',
    key: 'context',
    pri: 'high',
    re: /\b(?:as (?:we )?discussed|as per (?:our )?(?:discussion|call|chat|meeting)|like (?:last time|before)|same as (?:last time|before)|the one we (?:discussed|talked about)|we talked about|as (?:i|we) (?:said|mentioned) (?:earlier|before)|previous(?:ly)? (?:discussed|agreed))\b/gi,
    title: 'Something said elsewhere',
    why: 'This points to a conversation that is not in the message. Whatever was agreed there cannot be checked here.',
    ask: 'You wrote {qs}. Can you restate what was agreed there, in this thread, so it is written down?',
    short: 'Earlier conversation',
  },
]

// ---------- facts the client actually stated (Confirmed) ----------
export const FEATURES = [
  ['Login / sign-up', /\b(?:log[- ]?in|sign[- ]?(?:up|in)|authentication|user accounts?|registration)\b/i],
  ['Online payments', /\b(?:online payments?|payments?|pay online|checkout|stripe|razorpay|paypal|upi|payment gateway)\b/i],
  ['Shopping cart', /\b(?:shopping )?cart\b/i],
  ['Admin panel', /\badmin(?: panel| dashboard| side| area)?\b/i],
  ['Search', /\bsearch(?: bar| function(?:ality)?| feature)?\b/i],
  ['Contact form', /\bcontact (?:form|page|us)\b/i],
  ['Booking / appointments', /\b(?:book(?:ing)?s?|appointments?|reservations?|schedul(?:e|ing))\b/i],
  ['Chat / messaging', /\b(?:live chat|chat feature|messaging|in-app chat)\b/i],
  ['Notifications / reminders', /\b(?:notifications?|push alerts?|email alerts?|reminders?)\b/i],
  ['Image gallery', /\b(?:gallery|photo gallery)\b/i],
  ['Multiple languages', /\b(?:multi[- ]?lingual|multiple languages|bilingual)\b/i],
  ['Dark mode', /\bdark mode\b/i],
  ['Analytics', /\b(?:analytics|usage statistics|google analytics)\b/i],
  ['Newsletter signup', /\b(?:newsletter|mailing list|email subscription)\b/i],
  ['User profiles', /\b(?:user )?profiles?\b/i],
  ['Reviews / ratings', /\b(?:reviews?|ratings?|testimonials?)\b/i],
  ['Filters / sorting', /\b(?:filters?|sort(?:ing)?)\b/i],
  ['Inventory tracking', /\b(?:inventory|stock management)\b/i],
  ['Order tracking', /\border (?:tracking|status|history)\b/i],
  ['File upload', /\b(?:file upload|upload(?:s|ing)?)\b/i],
  ['Export / download', /\b(?:export|downloads?)\b/i],
  ['Mobile-friendly layout', /\b(?:mobile[- ]friendly|responsive)\b/i],
  ['Maps / location', /\b(?:google maps|store locator|location finder)\b/i],
  ['Social media links', /\b(?:social media (?:links?|integration)|instagram feed)\b/i],
]

export const TECH = [
  'React(?:\\.?js)?', 'Next\\.?js', 'Vue(?:\\.?js)?', 'Angular', 'WordPress', 'Shopify', 'Wix', 'Webflow', 'Squarespace',
  'Flutter', 'React Native', 'Android', 'iOS', 'Python', 'Django', 'Flask', 'FastAPI', 'Node(?:\\.?js)?', 'PHP', 'Laravel',
  'Firebase', 'MongoDB', 'MySQL', 'PostgreSQL', 'Figma', 'Canva', 'Photoshop', 'Illustrator', 'Premiere', 'After Effects',
  'Excel', 'Power BI', 'Tableau', 'AWS', 'WooCommerce', 'Java(?:Script)?', 'TypeScript', 'Swift', 'Kotlin',
].map((t) => new RegExp('\\b' + t + '\\b', 'i'))

// What the client wants delivered. First match in the text becomes the primary type.
export const TYPES = [
  {
    key: 'web',
    label: 'Website / web app',
    re: new RegExp(
      '\\b(?:(?:e-?commerce|ecommerce|shopping|online shopping|portfolio|business|company|personal|landing|booking|restaurant|news|educational|e-?learning|social)\\s+)?(?:web\\s?sites?|web\\s?pages?|web\\s?apps?|web\\s?applications?)\\b|\\be-?commerce(?:\\s+(?:store|shop|platform))?\\b|\\bonline\\s+(?:store|shop|marketplace)\\b|\\blanding\\s+pages?\\b|\\bportfolio\\b|\\bblog\\b(?!\\s+posts?)|\\bportal\\b',
      'i',
    ),
  },
  { key: 'app', label: 'Mobile app', re: /\b(?:(?:mobile|android|ios|iphone|cross[- ]platform)\s+)?apps?\b|\bmobile application\b/i },
  { key: 'logo', label: 'Logo / branding', re: /\blogos?\b|\bbrand identity\b|\bbranding\b/i },
  {
    key: 'design',
    label: 'Graphic design',
    re: /\b(?:posters?|flyers?|brochures?|banners?|social media (?:posts?|graphics?|creatives?)|infographics?|ui\/?ux(?: design)?|mock-?ups?|wireframes?|presentations?|pitch decks?|slides?|business cards?|packaging|thumbnails?|illustrations?|graphic design)\b/i,
  },
  { key: 'video', label: 'Video', re: /\b(?:(?:explainer|promo(?:tional)?|product)\s+)?videos?\b|\breels?\b|\banimations?\b|\bmotion graphics?\b/i },
  {
    key: 'writing',
    label: 'Writing',
    re: /\b(?:blog posts?|articles?|copywriting|content writing|e-?books?|white ?papers?|case stud(?:y|ies)|product descriptions?|press releases?)\b/i,
  },
  {
    key: 'data',
    label: 'Data / analytics',
    re: /\b(?:data analysis|data cleaning|data visuali[sz]ation|scrap(?:er|ing)|web scraping|spreadsheets?|excel (?:sheet|file|model)|machine learning model|ml model|datasets?|dashboards?)\b/i,
  },
  {
    key: 'software',
    label: 'Software / automation',
    re: /\b(?:apis?|back-?end|scripts?|automation|bots?|chatbots?|plug-?ins?|browser extension|cli tool|software|crm|erp|saas|tool|system)\b/i,
  },
]

// ---------- deadline / budget / count / misc patterns ----------
const DAY = 'monday|tuesday|wednesday|thursday|friday|saturday|sunday'
export const DEADLINE = [
  new RegExp(
    `\\b(?:by|before|until|till|on|due(?: on| by)?|deadline(?: is| of)?|no later than)\\s+(?:the\\s+)?(?:(?:next|this|coming)\\s+)?(?:${DAY}|tomorrow|tonight|(?:next|this|coming) (?:week|month)|end of (?:the )?(?:day|week|month|year)|eod|eow|eom)\\b`,
    'gi',
  ),
  new RegExp(
    `\\b(?:by|before|until|till|on|due(?: on)?|deadline(?: is)?)\\s+(?:the\\s+)?(?:\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?:${MONTHS})|(?:${MONTHS})\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?)(?:,?\\s+\\d{4})?\\b`,
    'gi',
  ),
  new RegExp(`\\b(?:in|within|over the next|inside)\\s+(?:${NUM_WORDS}|\\d+(?:-\\d+)?)\\s+(?:business\\s+|working\\s+)?(?:hours?|days?|weeks?|months?)\\b`, 'gi'),
  /\b(?:by|before|on|until)\s+\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?\b|\b\d{4}-\d{2}-\d{2}\b/gi,
]

export const BUDGET = [
  /(?:₹|rs\.?|inr|\$|usd|eur|€|£|gbp)\s?\d[\d,]*(?:\.\d+)?\s?(?:k|l|lakhs?|lacs?|million|m)?\b/gi,
  /\b\d[\d,]*(?:\.\d+)?\s?(?:k|lakhs?|lacs?|rupees|dollars|usd|inr)\b/gi,
]

export const COUNT = new RegExp(
  `\\b(\\d+|${NUM_WORDS.replace('a|an|', '')})[- ]*(rounds? of (?:revisions?|changes?|edits?)|revisions?|pages?|screens?|sections?|slides?|posts?|videos?|logos?|concepts?|designs?|banners?|posters?|articles?|words|minutes?|seconds?|languages?|products?|users?|templates?)\\b`,
  'gi',
)

export const BRANDING = [
  /\b(?:our|my|existing|current|attached|provided)\s+(?:company\s+|brand\s+)?(?:logo|brand(?:ing)?|colou?rs?|fonts?|style guide|brand guidelines?)\b/gi,
  /\bbrand (?:guidelines?|colou?rs?|kit)\b/gi,
  /\b(?:logo|style guide|brand kit) (?:is |will be )?(?:attached|provided|ready|available)\b/gi,
  /\b(?:red|blue|navy|green|teal|yellow|orange|purple|pink|black|white|grey|gray|brown|gold)(?:\s*(?:and|&|\/|,)\s*(?:red|blue|navy|green|teal|yellow|orange|purple|pink|black|white|grey|gray|brown|gold))?\s+(?:theme|colou?rs?|palette|scheme|tones?)\b/gi,
]

export const CONTENT_FROM_CLIENT = [
  /\b(?:i|we)(?:'ll| will)\s+(?:provide|send|share|supply|give)(?:\s+(?:you\s+)?(?:the\s+|all\s+(?:the\s+)?)?(?:content|text|copy|images?|photos?|pictures?|logo|videos?|data|details|material|assets|files))?/gi,
  /\b(?:content|text|copy|images?|photos?|pictures?|videos?)\s+(?:will be |is |are )?(?:provided|supplied|ready|available)\b/gi,
]
export const CONTENT_FROM_FREELANCER = /\byou(?:'ll| will| need to| have to| should)\s+(?:write|create|prepare|source)\s+(?:the\s+)?(?:content|text|copy|images)\b/gi

export const REVISIONS = /\b(?:unlimited|free|minor|major|\w+ rounds? of)\s+(?:revisions?|changes|edits|tweaks)\b/gi
export const FORMAT = /\b(?:png|jpe?g|svg|pdf|psd|eps|mp4|mov|1080p|4k|a[3-5] size|print(?:ed)?(?: use)?|for print|for web|instagram|youtube|linkedin)\b/gi
export const AUDIENCE =
  /\b(?:for|aimed at|targeting|target(?:ed)? audience(?: is| are)?)\s+(?:(?:our|my|the|local|small|young|college|corporate|senior)\s+)*(?:customers|clients|students|kids|children|teenagers|teens|doctors|patients|parents|teachers|farmers|startups|restaurants|shop owners|small businesses?|businesses|developers|designers|freelancers|employees|women|men|seniors|gamers|travell?ers|tourists|members|visitors)\b/gi
export const PURPOSE =
  /\b(?:so that|in order to|to help|to increase|to boost|to reduce|to improve|to sell|goal is|aim is|objective is|purpose is)\b[^.!?\n]{0,60}/gi
export const HOSTING = /\b(?:domain|hosting|deploy(?:ed|ment)?(?: on| to)?|maintenance|post[- ]launch support|play store|app store)\b/gi
export const PAYMENT = /\b(?:advance|upfront|milestones?|invoice|50\s?%|half upfront|pay(?:ment)? (?:on|after|before) (?:delivery|completion))\b/gi

// ---------- things a brief usually needs, checked when absent (Missing) ----------
// applies: project types it matters for ('*' = all). present(c) decides if the request covered it.
export const DIMS = [
  {
    key: 'deliverable',
    pri: 'high',
    applies: ['*'],
    present: (c) => c.types.length > 0,
    title: 'What is being delivered',
    why: 'No clear deliverable (website, app, logo, video…) is named.',
    ask: 'What exactly should be delivered at the end — a website, an app, designs, something else?',
    short: 'The deliverable',
  },
  {
    key: 'deadline',
    pri: 'high',
    applies: ['*'],
    present: (c) => c.has('deadline'),
    title: 'Delivery date',
    why: 'No date or duration is given.',
    ask: 'What date do you need the finished work by — and is there an earlier date for a first draft?',
    short: 'Delivery date',
  },
  {
    key: 'budget',
    pri: 'high',
    applies: ['*'],
    present: (c) => c.has('budget'),
    title: 'Budget',
    why: 'No amount or range is given.',
    ask: 'What is your budget for this, and is it a fixed amount or a range?',
    short: 'Budget',
  },
  {
    key: 'size',
    pri: 'high',
    applies: ['web', 'app', 'design', 'video', 'writing', 'logo'],
    present: (c) => c.has('scope'),
    title: (c) =>
      ({ web: 'Number of pages', app: 'Number of screens', design: 'Number of designs', video: 'Video length', writing: 'Length / word count', logo: 'Number of logo concepts' })[c.primary] ||
      'Size of the work',
    why: 'No count or length is given, so the size of the job is unknown.',
    ask: (c) =>
      ({
        web: 'How many pages do you need, and which ones (home, about, contact, products…)?',
        app: 'How many screens or main sections should the app have, and which ones?',
        design: 'How many designs do you need, and in how many sizes or variations?',
        video: 'How long should the video be, and in what format?',
        writing: 'How long should each piece be, and how many do you need?',
        logo: 'How many logo concepts should I present, and how many will be refined?',
      })[c.primary] || 'How big is this job — how many items, pages or hours do you expect?',
    short: 'Size of the work',
  },
  {
    key: 'features',
    pri: 'high',
    applies: ['web', 'app', 'software'],
    present: (c) => c.featureCount >= 2 || c.staticSite,
    title: 'Feature list',
    why: (c) => (c.featureCount === 1 ? 'Only one feature is stated. A build needs the full list.' : 'No features are listed.'),
    ask: 'Which features are must-haves for the first version, and which can wait?',
    short: 'Feature list',
  },
  {
    key: 'platform',
    pri: 'medium',
    applies: ['web', 'app', 'software'],
    present: (c) => c.has('tech') || c.platformInType,
    title: (c) => (c.primary === 'app' ? 'Platforms (Android / iOS / both)' : 'Technology or platform'),
    why: 'No platform or tool is named.',
    ask: (c) =>
      c.primary === 'app'
        ? 'Should the app work on Android, iOS or both?'
        : 'Do you need it on a particular platform or tool (WordPress, Shopify, custom code), or is that my call?',
    short: 'Platform',
  },
  {
    key: 'branding',
    pri: 'medium',
    applies: ['web', 'app', 'design', 'video'],
    present: (c) => c.has('branding') || c.has('reference'),
    title: 'Logo, colours and fonts',
    why: 'It is not said whether brand assets already exist.',
    ask: 'Do you already have a logo, brand colours and fonts I should use?',
    short: 'Brand assets',
  },
  {
    key: 'content',
    pri: 'medium',
    applies: ['web', 'app', 'video'],
    present: (c) => c.has('content'),
    title: 'Who supplies the content',
    why: 'Nothing says who writes the text or provides images and videos.',
    ask: 'Who will supply the text, images and other content — you or me?',
    short: 'Content',
  },
  {
    key: 'audience',
    pri: 'medium',
    applies: ['*'],
    present: (c) => c.has('audience'),
    title: 'Target audience',
    why: 'The people who will use or see the result are not described.',
    ask: 'Who is this for? Who will use or see the result?',
    short: 'Audience',
  },
  {
    key: 'revisions',
    pri: 'medium',
    applies: ['web', 'design', 'video', 'logo', 'writing'],
    present: (c) => c.has('revisions'),
    title: 'Revision rounds and approval',
    why: 'The number of changes included, and who approves, is not stated.',
    ask: 'How many rounds of changes are included, and who gives the final approval?',
    short: 'Revisions and approval',
  },
  {
    key: 'format',
    pri: 'medium',
    applies: ['logo', 'design', 'video'],
    present: (c) => c.has('format'),
    title: 'File formats and where it is used',
    why: 'No file format, size or place of use is mentioned.',
    ask: 'Which file formats and sizes do you need, and where will it be used — print, web, social media?',
    short: 'File formats',
  },
  {
    key: 'hosting',
    pri: 'low',
    applies: ['web', 'app', 'software'],
    present: (c) => c.has('hosting'),
    title: 'Hosting, domain and support after launch',
    why: 'Nothing says who sets up hosting or what happens after delivery.',
    ask: 'Who sets up hosting, the domain and publishing — and is any support after launch included?',
    short: 'Hosting and support',
  },
  {
    key: 'payment',
    pri: 'low',
    applies: ['*'],
    present: (c) => c.has('payment'),
    title: 'Payment terms',
    why: 'How and when payment happens is not mentioned.',
    ask: 'How will payment work — upfront, in milestones, or on delivery?',
    short: 'Payment terms',
  },
  {
    key: 'goal',
    pri: 'low',
    applies: ['*'],
    present: (c) => c.has('purpose'),
    title: 'What success looks like',
    why: 'No goal is given, so there is no way to judge whether the result worked.',
    ask: 'What is this meant to achieve — what would make you say it worked?',
    short: 'Goal',
  },
  {
    key: 'reference',
    pri: 'low',
    applies: ['web', 'app', 'design', 'video', 'logo'],
    present: (c) => c.has('reference'),
    title: 'Examples you like',
    why: 'No example sites, apps or designs are given.',
    ask: 'Are there any sites, apps or designs you like (or dislike) that I should look at?',
    short: 'Examples',
  },
]

export const PRI_ORDER = { high: 0, medium: 1, low: 2 }
