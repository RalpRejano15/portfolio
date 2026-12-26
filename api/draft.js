// Vercel version of the draft writer. Uses Vercel AI Gateway with a free-tier model (no API key).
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
const MODELS = ["openai/gpt-5.4-mini", "openai/gpt-oss-120b"];
const hits = new Map(); // best-effort limit: 5 a minute per visitor on each server instance
const json = (body, status = 200) => Response.json(body, { status });

export async function POST(req) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  if (!origin || new URL(origin).host !== host) return json({ error: "origin" }, 403);
  const ip = req.headers.get("x-forwarded-for") || "?", now = Date.now();
  const recent = (hits.get(ip) || []).filter(t => now - t < 60000);
  if (recent.length >= 5) return json({ error: "slow down" }, 429);
  hits.set(ip, [...recent, now]);
  let data;
  try { data = await req.json(); } catch { return json({ error: "json" }, 400); }
  const instruction = typeof data?.instruction === "string" ? data.instruction.trim() : "";
  const email = EMAILS[data?.email];
  if (!instruction || instruction.length > 200 || !email) return json({ error: "input" }, 400);
  const token = process.env.AI_GATEWAY_API_KEY || req.headers.get("x-vercel-oidc-token") || process.env.VERCEL_OIDC_TOKEN;
  if (!token) return json({ error: "unavailable" }, 503);
  for (const model of MODELS) {
    try {
      const r = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(9000),
        body: JSON.stringify({
          model, max_tokens: 800,
          messages: [{ role: "system", content: SYSTEM }, { role: "user", content: `Email: ${email}\n\nInstruction: ${instruction}` }]
        })
      });
      if (!r.ok) { console.error("gateway", model, r.status, await r.text()); continue; }
      const draft = (await r.json()).choices?.[0]?.message?.content?.trim();
      if (draft) return json({ draft, by: "AI" });
    } catch (e) { console.error("gateway", model, e); }
  }
  return json({ error: "ai" }, 502);
}
