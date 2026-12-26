import { audit, paymentAdvice } from './engine.mjs';
import { rateCard, history, samples } from './samples.mjs';

const $ = (id) => document.getElementById(id);
const inr = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

let current = null;      // { invoice, deliveryNote }
let currentSample = null;
let lastResult = null;
let lastAdvice = null;
let lang = 'en';
let modelReady = false;

/* ---------- samples ---------- */
function renderSamples() {
  const box = $('sampleList');
  box.innerHTML = '';
  samples.forEach((s) => {
    const b = document.createElement('button');
    b.className = 'sample' + (currentSample === s.id ? ' on' : '');
    b.innerHTML = `<span><span class="s-name">${s.name}</span><span class="s-meta">${s.meta}</span></span><span class="s-amt">${inr(s.invoice.total)}</span>`;
    b.onclick = () => {
      currentSample = s.id;
      current = { invoice: s.invoice, deliveryNote: s.deliveryNote };
      $('invoiceLabel').textContent = `${s.invoice.supplier} · ${s.invoice.invoice_no}`;
      renderSamples();
      run();
    };
    box.appendChild(b);
  });
}

/* ---------- audit ---------- */
function run() {
  if (!current) return;
  const r = audit(current.invoice, rateCard, history, current.deliveryNote);
  const advice = paymentAdvice(r);
  lastResult = r; lastAdvice = advice;

  $('vValue').textContent = inr(r.invoice_value);
  $('vExposure').textContent = r.clean ? '₹0.00' : inr(r.exposure);
  $('vPct').textContent = r.clean ? '0.0%' : r.exposure_pct.toFixed(1) + '%';
  $('vCount').textContent = String(r.flags.length);

  const box = $('findings');
  box.innerHTML = '';
  if (r.clean) {
    box.innerHTML = '<p class="empty">Every line checks out. Pay the full amount.</p>';
  } else {
    r.flags.forEach((f) => {
      const d = document.createElement('div');
      d.className = 'finding ' + f.severity;
      d.innerHTML = `
        <div class="f-top">
          <span class="f-what">${escapeHtml(f.message)}</span>
          <span class="f-rupees">${f.rupees ? inr(f.rupees) : 'review'}</span>
        </div>
        <div class="f-ev">${escapeHtml(f.evidence)}</div>
        <div class="f-tag">line ${f.line ?? '—'} · ${f.code.replaceAll('_', ' ').toLowerCase()} · ${f.severity}</div>`;
      box.appendChild(d);
    });
  }

  const trace = $('trace');
  trace.innerHTML = '';
  r.trace.forEach((t) => {
    const li = document.createElement('li');
    li.innerHTML = `<span class="p">${t.phase}</span><span class="d">${escapeHtml(t.detail)}</span>`;
    trace.appendChild(li);
  });

  $('advice').textContent = advice.note;
  draft();
}

/* ---------- drafting ---------- */
function templateDraft() {
  if (!lastResult) return '';
  const r = lastResult, a = lastAdvice;
  const inv = current.invoice;
  const top = r.flags.slice(0, 4).map((f, i) => `${i + 1}. ${f.message}${f.rupees ? ` (${inr(f.rupees)})` : ''}`).join('\n');

  if (lang === 'ta') {
    return `வணக்கம் ${inv.supplier || ''},\n\n${inv.invoice_no} (${inv.date}) பில்லை பார்த்தோம். ${r.flags.length} விஷயங்கள் சரியில்லை. மொத்தம் ${inr(r.exposure)} அதிகமாக வருகிறது.\n\n${top}\n\nசரி செய்து புது பில் அனுப்புங்க. இப்போது ${inr(a.pay)} மட்டும் அனுப்புகிறோம், ${inr(a.hold)} சரி ஆனதும் அனுப்புகிறோம்.\n\nநன்றி.`;
  }
  return `Hello ${inv.supplier || ''},\n\nWe checked invoice ${inv.invoice_no} (${inv.date}). ${r.flags.length} lines do not match what we agreed. The difference is ${inr(r.exposure)} in total.\n\n${top}\n\nPlease correct these and send a revised invoice. We are releasing ${inr(a.pay)} now and holding ${inr(a.hold)} until the corrections come through.\n\nThank you.`;
}

async function draft() {
  const el = $('draft');
  el.textContent = templateDraft();
  if (!lastResult || lastResult.clean) return;
  if (!modelReady) return;
  el.dataset.loading = '1';
  try {
    const res = await fetch('/.netlify/functions/agent', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ mode: 'draft', lang, invoice: current.invoice, result: lastResult, advice: lastAdvice }),
    });
    if (!res.ok) throw new Error('agent ' + res.status);
    const data = await res.json();
    if (data && data.text) el.textContent = data.text;
  } catch (e) {
    /* the template stands; the numbers are already right */
  } finally {
    delete el.dataset.loading;
  }
}

/* ---------- paste path ---------- */
function parsePasted(text) {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const out = [];
  for (const l of lines) {
    const parts = l.split('|').map((p) => p.trim());
    if (parts.length < 4) continue;
    const [description, qty, rate, gst] = parts;
    const q = Number(qty), r = Number(rate), g = Number(gst.replace('%', ''));
    if (!description || !Number.isFinite(q) || !Number.isFinite(r)) continue;
    const card = rateCard.find((c) => c.name.toLowerCase() === description.toLowerCase());
    out.push({
      sku: card ? card.sku : undefined,
      description, qty: q, rate: r,
      amount: Math.round(q * r * 100) / 100,
      tax_rate: Number.isFinite(g) ? g : (card ? card.gst : 5),
    });
  }
  const subtotal = out.reduce((s, l) => s + l.amount, 0);
  const tax = out.reduce((s, l) => s + l.amount * (l.tax_rate || 0) / 100, 0);
  return {
    invoice: {
      invoice_no: 'PASTED-' + new Date().toISOString().slice(5, 10).replace('-', ''),
      supplier: 'Pasted invoice', date: new Date().toISOString().slice(0, 10),
      lines: out, total: Math.round((subtotal + tax) * 100) / 100,
    },
    deliveryNote: null,
  };
}

/* ---------- wiring ---------- */
function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

document.querySelectorAll('.tab[data-tab]').forEach((t) => {
  t.onclick = () => {
    document.querySelectorAll('.tab[data-tab]').forEach((x) => x.classList.toggle('active', x === t));
    $('tab-sample').classList.toggle('hidden', t.dataset.tab !== 'sample');
    $('tab-paste').classList.toggle('hidden', t.dataset.tab !== 'paste');
  };
});
document.querySelectorAll('.tab[data-lang]').forEach((t) => {
  t.onclick = () => {
    lang = t.dataset.lang;
    document.querySelectorAll('.tab[data-lang]').forEach((x) => x.classList.toggle('active', x === t));
    draft();
  };
});
$('runPaste').onclick = () => {
  const parsed = parsePasted($('pasteBox').value);
  if (!parsed.invoice.lines.length) {
    $('invoiceLabel').textContent = 'could not read any lines, use description | qty | rate | gst%';
    return;
  }
  currentSample = null;
  current = parsed;
  $('invoiceLabel').textContent = `${parsed.invoice.supplier} · ${parsed.invoice.invoice_no}`;
  renderSamples();
  run();
};
$('runAgent').onclick = () => {
  if (!current) { currentSample = samples[0].id; current = { invoice: samples[0].invoice, deliveryNote: null }; renderSamples(); }
  run();
};
$('copyDraft').onclick = async () => {
  try { await navigator.clipboard.writeText($('draft').textContent); $('copyDraft').textContent = 'Copied'; setTimeout(() => ($('copyDraft').textContent = 'Copy'), 1400); } catch (e) {}
};

(async function health() {
  renderSamples();
  try {
    const res = await fetch('/.netlify/functions/agent?health=1');
    const data = await res.json();
    modelReady = !!data.model;
    $('keyState').textContent = modelReady ? 'model: live' : 'model: offline, checks only';
  } catch (e) {
    $('keyState').textContent = 'model: offline, checks only';
  }
})();
