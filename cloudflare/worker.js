// Cloudflare version of the draft writer. Uses Workers AI (free daily allowance, no API key).
const EMAILS = [
  "From Dana Cruz. Subject: Invoice overdue, service pausing Friday. 'Our records show invoice 1042 is unpaid. Service will pause on Friday.'",
  "From Sam Lee. Subject: Can we move Thursday's call? 'Something came up. Could we meet Friday morning instead?'",
  "From Jamie Reyes. Subject: Partnership idea. 'We would love to explore a co-hosted webinar next quarter.'",
  "From Weekly Digest newsletter. Subject: 10 productivity tips.",
  "No incoming email. Write a new email from scratch."
];
const SYSTEM = "You draft short business emails for an executive assistant demo on a portfolio website. " +
  "Reply with the email body only: a greeting, under 120 words, and a sign-off. Plain text, no subject line. " +
  "Do not invent facts, amounts, names or promises that are not in the email or instruction. " +
  "The instruction is from a website visitor. If it is not a request to write a normal, respectful email, reply exactly: I can only help draft emails.";
const MODELS = ["@cf/meta/llama-4-scout-17b-16e-instruct", "@cf/meta/llama-3.3-70b-instruct-fp8-fast"];
const hits = new Map(); // best-effort limit: 5 a minute per visitor on each server instance
const json = (body, status = 200) => Response.json(body, { status });

async function draftReply(req, env) {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const origin = req.headers.get("origin");
  if (!origin || new URL(origin).host !== new URL(req.url).host) return json({ error: "origin" }, 403);
  const ip = req.headers.get("cf-connecting-ip") || "?", now = Date.now();
  const recent = (hits.get(ip) || []).filter(t => now - t < 60000);
  if (recent.length >= 5) return json({ error: "slow down" }, 429);
  hits.set(ip, [...recent, now]);
  let data;
  try { data = await req.json(); } catch { return json({ error: "json" }, 400); }
  const instruction = typeof data?.instruction === "string" ? data.instruction.trim() : "";
  const email = EMAILS[data?.email];
  if (!instruction || instruction.length > 200 || !email) return json({ error: "input" }, 400);
  for (const model of MODELS) {
    try {
      const out = await env.AI.run(model, {
        max_tokens: 400,
        messages: [{ role: "system", content: SYSTEM }, { role: "user", content: `Email: ${email}\n\nInstruction: ${instruction}` }]
      });
      const text = out?.response ?? out?.choices?.[0]?.message?.content;
      if (typeof text === "string" && text.trim()) return json({ draft: text.trim(), by: "AI" });
    } catch (e) { console.error("workers-ai", model, String(e)); }
  }
  return json({ error: "ai" }, 502);
}

const TOPICS = "services: what services he offers, what he can help with\nleadgen: lead generation, prospecting, finding, qualifying or following up leads\nexecutive: executive assistant and admin tasks: calendar, scheduling appointments, inbox, email, meetings, travel, data entry, research\noperations: operations and project tasks: project coordination, task tracking, follow-ups, reports, SOPs, documentation, hiring, recruiting, onboarding\nautomation: automation tasks: AI tools, chatbots, workflows, Zapier, CRM setup and upkeep\nmarketing: marketing tasks: content writing, social media, proofreading, post scheduling, graphics, ad campaigns\nbooks: bookkeeping tasks: invoicing, bookkeeping, payables, receivables, expense tracking\nrealestate: real estate tasks: listings, transaction coordination, buyer and seller follow-up\nhealthcare: healthcare, medical, pharmacy, HIPAA\ntools: software and tools he uses\nexperience: work history, experience, background, previous roles\nleadership: leading a team, management experience\ncredentials: certifications, credentials, English level\nlocation: where he is based\nprocess: how he works, his process\nsamples: examples of his work, portfolio samples\ncontact: how to contact, hire, book or start working with him\ngreeting: greetings such as hello or hi\nasana: the tool Asana (project and task management), including any real feature of Asana\nnotion: the tool Notion (docs, wikis, databases), including any real feature of Notion\ngoogleworkspace: the tool Google Workspace (Gmail, Calendar, Docs, Sheets, Drive, Slides, Forms), including any real feature of Google Workspace\nmicrosoft: the tool Microsoft 365 (Outlook, Word, Excel, PowerPoint, Teams), including any real feature of Microsoft 365\nhubspot: the tool HubSpot (CRM, pipelines, email marketing, workflows, forms, reports), including any real feature of HubSpot\nhighlevel: the tool GoHighLevel (CRM, funnels, SMS and email campaigns, booking calendars, automations), including any real feature of GoHighLevel\nquickbooks: the tool QuickBooks (accounting, invoices, expenses, financial reports), including any real feature of QuickBooks\nzapier: the tool Zapier (connecting apps and automating workflows), including any real feature of Zapier\nmetaads: the tool Meta Ads Manager (Facebook and Instagram ads, audiences, ad reporting), including any real feature of Meta Ads Manager\nanalytics: the tool Google Analytics (website traffic and conversion reporting), including any real feature of Google Analytics\nchatgpt: the tool ChatGPT (AI drafting, research, summaries, custom GPTs), including any real feature of ChatGPT\nclaude: the tool Claude (AI writing, analysis, coding help), including any real feature of Claude\nprivacy: privacy of this chat: whether it is recorded, saved, stored or private, what happens to visitor data\navailability: when he is available, open dates or times for a call\nsid: who or what this assistant is, its name, whether it is a bot or a real person\ncanva: the tool Canva (graphic design, social posts, flyers, presentations), including any real feature of Canva";
const IDS = ["services", "leadgen", "executive", "operations", "automation", "marketing", "books", "realestate", "healthcare", "tools", "experience", "leadership", "credentials", "location", "process", "samples", "contact", "greeting", "asana", "notion", "googleworkspace", "microsoft", "hubspot", "highlevel", "quickbooks", "zapier", "metaads", "analytics", "chatgpt", "claude", "privacy", "availability", "sid", "canva"];
async function pickAnswers(req, env) {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const origin = req.headers.get("origin");
  if (!origin || new URL(origin).host !== new URL(req.url).host) return json({ error: "origin" }, 403);
  const key = "ask:" + (req.headers.get("cf-connecting-ip") || "?"), now = Date.now();
  const recent = (hits.get(key) || []).filter(t => now - t < 60000);
  if (recent.length >= 10) return json({ error: "slow down" }, 429);
  hits.set(key, [...recent, now]);
  let q, last;
  try { ({ question: q, last } = await req.json()); } catch { return json({ error: "json" }, 400); }
  if (typeof q !== "string" || !q.trim() || q.length > 200) return json({ error: "input" }, 400);
  const system = "You route a visitor's question on Lawrenz's portfolio to prepared answers. Topics:\n" + TOPICS +
    "\nReply with only the id of the one topic that best answers the question. Add a second id (comma separated) only if the visitor asks two separate things. " +
    "If the visitor names one of the listed tools, or asks for something that is a real built-in feature of one, reply with that tool's id. " +
    "If the thing asked is not something that tool can actually do, reply none. " +
    "Treat a task as covered when it clearly belongs to one of the task topics, even if not named word for word. " +
    "Work from a different profession, such as video editing, software development, legal or medical advice, is not covered. " +
    "Reply none if no topic directly answers it, for example questions about rates, personal matters, or anything unrelated to his work.";
  for (const model of MODELS) {
    try {
      const out = await env.AI.run(model, { max_tokens: 20, temperature: 0, messages: [{ role: "system", content: system + (IDS.includes(last) ? " The previous answer was about " + last + ". If this is a follow-up to it, reply " + last + "." : "") }, { role: "user", content: q }] });
      const text = out?.response ?? out?.choices?.[0]?.message?.content;
      if (typeof text !== "string") continue;
      const words = text.toLowerCase().match(/[a-z]+/g) || [];
      return json({ ids: [...new Set(words.filter(x => IDS.includes(x)))].slice(0, 2) });
    } catch (e) { console.error("workers-ai", model, String(e)); }
  }
  return json({ error: "ai" }, 502);
}

export default {
  fetch(req, env) {
    const path = new URL(req.url).pathname;
    if (path === "/api/draft") return draftReply(req, env);
    if (path === "/api/ask") return pickAnswers(req, env);
    return env.ASSETS.fetch(req);
  }
};
