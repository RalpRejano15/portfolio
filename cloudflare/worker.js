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

export default {
  fetch(req, env) {
    return new URL(req.url).pathname === "/api/draft" ? draftReply(req, env) : env.ASSETS.fetch(req);
  }
};
