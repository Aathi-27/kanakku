// The only place the model is used: reading loose invoice text and writing the dispute message.
// It never returns a number that the deterministic engine has not already computed.

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MODEL = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

async function callGroq(messages, { maxTokens = 700, temperature = 0.2 } = {}) {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error('no_key');
  const res = await fetch(GROQ_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify({ model: MODEL, messages, max_tokens: maxTokens, temperature }),
  });
  if (!res.ok) throw new Error('groq_' + res.status);
  const data = await res.json();
  return (data.choices?.[0]?.message?.content || '').trim();
}

function money(n) {
  return '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default async (req) => {
  const url = new URL(req.url);

  if (req.method === 'GET') {
    return json({ ok: true, model: !!process.env.GROQ_API_KEY, model_name: MODEL });
  }

  let body;
  try { body = await req.json(); } catch { return json({ error: 'bad_json' }, 400); }

  if (body.mode === 'draft') {
    const { invoice = {}, result = {}, advice = {}, lang = 'en' } = body;
    const lines = (result.flags || []).slice(0, 8)
      .map((f, i) => `${i + 1}. line ${f.line ?? '-'}: ${f.message}${f.rupees ? ` — ${money(f.rupees)}` : ''}`)
      .join('\n');

    const language = lang === 'ta'
      ? 'Write in Tamil, the way a shop owner in Chennai writes to a supplier on WhatsApp: plain, respectful, no legal language.'
      : 'Write in simple Indian business English, the way a shop owner writes to a supplier on WhatsApp: plain, respectful, no legal language.';

    const system = `You write short WhatsApp messages from a small shop owner to a supplier about an incorrect invoice. ${language}
Rules:
- Use only the facts and rupee figures given. Never invent a number, an item, a date or a discount.
- Under 120 words. Greet, state the invoice number and date, list the problems briefly, say what will be paid now and what is held, ask for a corrected invoice.
- No emojis, no bullet symbols other than plain numbers, no signature block.`;

    const user = `Invoice: ${invoice.invoice_no || 'unnumbered'} dated ${invoice.date || 'unknown'} from ${invoice.supplier || 'the supplier'}.
Invoice value: ${money(result.invoice_value)}.
Amount in dispute: ${money(result.exposure)}.
Amount to release now: ${money(advice.pay)}.
Problems found:
${lines || 'none'}`;

    try {
      const text = await callGroq([{ role: 'system', content: system }, { role: 'user', content: user }], { maxTokens: 420 });
      return json({ text, source: 'model' });
    } catch (e) {
      return json({ error: String(e.message || e), source: 'fallback' }, 200);
    }
  }

  if (body.mode === 'extract') {
    const text = String(body.text || '').slice(0, 6000);
    if (!text.trim()) return json({ error: 'empty' }, 400);
    const system = `You turn a supplier invoice, pasted as loose text, into JSON. Return ONLY a JSON array, no prose.
Each item: {"description": string, "qty": number, "rate": number, "tax_rate": number, "amount": number}.
If a field is missing, use null. Never invent a line that is not in the text. Tax rate is a percentage such as 5 or 18.`;
    try {
      const raw = await callGroq([{ role: 'system', content: system }, { role: 'user', content: text }], { maxTokens: 900, temperature: 0 });
      const start = raw.indexOf('[');
      const end = raw.lastIndexOf(']');
      const lines = JSON.parse(raw.slice(start, end + 1));
      return json({ lines, source: 'model' });
    } catch (e) {
      return json({ error: String(e.message || e), source: 'fallback' }, 200);
    }
  }

  return json({ error: 'unknown_mode' }, 400);
};
