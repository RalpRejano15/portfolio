// Writes an email draft with Claude through Netlify AI Gateway (no API key needed).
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

const json = (body, status = 200) => Response.json(body, { status });

export default async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const origin = req.headers.get("origin");
  if (!origin || new URL(origin).host !== new URL(req.url).host) return json({ error: "origin" }, 403);
  let data;
  try { data = await req.json(); } catch { return json({ error: "json" }, 400); }
  const instruction = typeof data?.instruction === "string" ? data.instruction.trim() : "";
  const email = EMAILS[data?.email];
  if (!instruction || instruction.length > 200 || !email) return json({ error: "input" }, 400);
  const { ANTHROPIC_API_KEY: key, ANTHROPIC_BASE_URL: base } = process.env;
  if (!key || !base) return json({ error: "unavailable" }, 503);
  try {
    const r = await fetch(`${base}/v1/messages`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: "claude-haiku-5-5", max_tokens: 400, thinking: { type: "disabled" }, system: SYSTEM,
        messages: [{ role: "user", content: `Email: ${email}\n\nInstruction: ${instruction}` }]
      })
    });
    if (!r.ok) { console.error("gateway", r.status, await r.text()); return json({ error: "ai" }, 502); }
    const out = await r.json();
    const draft = (out.content || []).filter(b => b.type === "text").map(b => b.text).join("").trim();
    if (!draft || out.stop_reason === "refusal") return json({ error: "empty" }, 502);
    return json({ draft });
  } catch (e) { console.error(e); return json({ error: "ai" }, 502); }
};

export const config = {
  path: "/api/draft",
  rateLimit: { windowLimit: 5, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
