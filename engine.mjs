// Kanakku reconciliation engine.
// Deterministic: every rupee figure here is arithmetic on the shop's own data.
// No model output ever reaches these numbers.

export const DEFAULTS = {
  rateTolerancePct: 0.5,   // a rate this far above the card is flagged
  jumpTolerancePct: 2,     // a rate this far above the last invoice is flagged
  minExposure: 1,          // ignore rounding dust below one rupee
  highExposure: 500,       // severity threshold in rupees
};

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

function pct(a, b) {
  if (!b) return 0;
  return ((a - b) / b) * 100;
}

function findCard(rateCard, line) {
  if (!rateCard) return null;
  const sku = (line.sku || '').trim().toLowerCase();
  if (sku) {
    const bySku = rateCard.find((c) => (c.sku || '').toLowerCase() === sku);
    if (bySku) return bySku;
  }
  const name = (line.description || '').trim().toLowerCase();
  return rateCard.find((c) => (c.name || '').trim().toLowerCase() === name) || null;
}

function lastRate(history, line) {
  if (!Array.isArray(history)) return null;
  const sku = (line.sku || '').trim().toLowerCase();
  const name = (line.description || '').trim().toLowerCase();
  let best = null;
  for (const inv of history) {
    for (const l of inv.lines || []) {
      const match = (sku && (l.sku || '').toLowerCase() === sku) ||
        (!sku && name && (l.description || '').toLowerCase() === name);
      if (!match) continue;
      const d = inv.date || '';
      if (!best || d > best.date) best = { date: d, rate: Number(l.rate), invoice: inv.invoice_no };
    }
  }
  return best;
}

function deliveryQty(deliveryNote, line) {
  if (!deliveryNote || !Array.isArray(deliveryNote.lines)) return null;
  const sku = (line.sku || '').trim().toLowerCase();
  const name = (line.description || '').trim().toLowerCase();
  const hit = deliveryNote.lines.find((l) =>
    (sku && (l.sku || '').toLowerCase() === sku) ||
    (!sku && name && (l.description || '').toLowerCase() === name));
  // An item the delivery note never mentions is unknown, not zero: a missing row
  // is not evidence that nothing arrived.
  return hit ? Number(hit.qty) : null;
}

export function audit(invoice, rateCard, history, deliveryNote, options = {}) {
  const opt = { ...DEFAULTS, ...options };
  const flags = [];
  const lines = invoice.lines || [];
  const trace = [];
  const step = (phase, detail) => trace.push({ phase, detail, at: trace.length });

  step('perceive', `read ${lines.length} line${lines.length === 1 ? '' : 's'} from invoice ${invoice.invoice_no || '(unnumbered)'}`);
  step('plan', 'checks: rate vs card, rate vs last invoice, quantity vs delivery note, line arithmetic, tax slab, duplicates, invoice total');

  const add = (f) => {
    if (Math.abs(f.rupees) < opt.minExposure && f.rupees !== 0) return;
    if (f.rupees === 0 && f.code !== 'UNKNOWN_ITEM' && f.code !== 'TAX_WRONG') return;
    flags.push(f);
  };

  const seen = new Map();
  let lineSum = 0;

  lines.forEach((line, i) => {
    const qty = Number(line.qty || 0);
    const rate = Number(line.rate || 0);
    const amount = Number(line.amount ?? qty * rate);
    const taxRate = Number(line.tax_rate ?? 0);
    const card = findCard(rateCard, line);
    const last = lastRate(history, line);
    lineSum += amount;

    step('tool', `line ${i + 1} ${line.description || line.sku}: qty ${qty} x ${rate} = ${round2(qty * rate)}, amount on invoice ${amount}`);

    // 1. arithmetic on the line
    const mathDelta = round2(amount - qty * rate);
    if (Math.abs(mathDelta) > 0.5) {
      add({
        code: 'LINE_MATH', line: i + 1, sku: line.sku || null, description: line.description,
        severity: Math.abs(mathDelta) >= opt.highExposure ? 'high' : 'medium',
        rupees: round2(Math.abs(mathDelta)),
        message: `Quantity times rate is ${round2(qty * rate)} but the invoice charges ${amount}`,
        evidence: `${qty} x ${rate} = ${round2(qty * rate)}; charged ${amount}`,
      });
    }

    // 2. rate against the agreed card
    if (card && card.rate != null) {
      const delta = pct(rate, Number(card.rate));
      if (delta > opt.rateTolerancePct) {
        const rupees = round2((rate - Number(card.rate)) * qty);
        add({
          code: 'RATE_ABOVE_CARD', line: i + 1, sku: line.sku || null, description: line.description,
          severity: rupees >= opt.highExposure || delta > 10 ? 'high' : 'medium',
          rupees,
          message: `Rate ${rate} is ${delta.toFixed(1)}% above the agreed rate ${card.rate}`,
          evidence: `card ${card.rate} vs invoice ${rate}, ${qty} units`,
        });
      }
    } else if (!last) {
      add({
        code: 'UNKNOWN_ITEM', line: i + 1, sku: line.sku || null, description: line.description,
        severity: 'low', rupees: 0,
        message: 'No agreed rate and no earlier invoice for this item, so the rate cannot be checked',
        evidence: line.description || line.sku || 'unlabelled line',
      });
    }

    // 3. rate against the last time this shop bought it
    if (last && last.rate) {
      const delta = pct(rate, last.rate);
      if (delta > opt.jumpTolerancePct) {
        const rupees = round2((rate - last.rate) * qty);
        add({
          code: 'RATE_JUMP', line: i + 1, sku: line.sku || null, description: line.description,
          severity: rupees >= opt.highExposure || delta > 10 ? 'high' : 'medium',
          rupees,
          message: `Rate ${rate} is ${delta.toFixed(1)}% above ${last.rate} on invoice ${last.invoice || ''} (${last.date || 'earlier'})`,
          evidence: `last paid ${last.rate}, now ${rate}, ${qty} units`,
        });
      }
    }

    // 4. quantity against the delivery note
    const dn = deliveryQty(deliveryNote, line);
    if (deliveryNote && dn !== null && qty > dn) {
      const rupees = round2((qty - dn) * rate);
      add({
        code: 'QTY_MISMATCH', line: i + 1, sku: line.sku || null, description: line.description,
        severity: rupees >= opt.highExposure ? 'high' : 'medium',
        rupees,
        message: `Invoice bills ${qty} but the delivery note records ${dn}`,
        evidence: `delivery note ${dn}, invoice ${qty}`,
      });
    }

    // 5. tax slab against the card
    if (card && card.gst != null && Number(card.gst) !== taxRate) {
      const rupees = round2(qty * rate * (taxRate - Number(card.gst)) / 100);
      add({
        code: 'TAX_WRONG', line: i + 1, sku: line.sku || null, description: line.description,
        severity: Math.abs(rupees) >= opt.highExposure ? 'high' : 'low',
        rupees: round2(Math.abs(rupees)),
        message: `GST is charged at ${taxRate}% but this item is ${card.gst}%`,
        evidence: `card ${card.gst}%, invoice ${taxRate}%`,
      });
    }

    // 6. the same item billed twice
    const key = `${(line.sku || line.description || '').toLowerCase()}|${rate}`;
    if (seen.has(key)) {
      add({
        code: 'DUPLICATE', line: i + 1, sku: line.sku || null, description: line.description,
        severity: amount >= opt.highExposure ? 'high' : 'medium',
        rupees: round2(amount),
        message: `Same item at the same rate appears again on line ${seen.get(key)}`,
        evidence: `${line.description || line.sku} at ${rate}, twice`,
      });
    } else {
      seen.set(key, i + 1);
    }
  });

  // 7. invoice total
  const declared = Number(invoice.total);
  if (Number.isFinite(declared) && declared > 0) {
    const taxTotal = lines.reduce((s, l) => s + Number(l.amount ?? 0) * Number(l.tax_rate ?? 0) / 100, 0);
    const expected = round2(lineSum + taxTotal);
    const delta = round2(declared - expected);
    if (Math.abs(delta) > 1) {
      add({
        code: 'TOTAL_MATH', line: null, sku: null, description: 'Invoice total',
        severity: Math.abs(delta) >= opt.highExposure ? 'high' : 'medium',
        rupees: round2(Math.abs(delta)),
        message: `Lines plus tax come to ${expected} but the invoice total says ${declared}`,
        evidence: `lines ${round2(lineSum)} + tax ${round2(taxTotal)} = ${expected}; declared ${declared}`,
      });
    }
  }

  const exposure = round2(flags.reduce((s, f) => s + (f.rupees || 0), 0));
  const bySeverity = { high: 0, medium: 0, low: 0 };
  flags.forEach((f) => { bySeverity[f.severity] = (bySeverity[f.severity] || 0) + 1; });
  const invoiceValue = round2(lines.reduce((s, l) => s + Number(l.amount ?? 0), 0));

  step('decide', `${flags.length} finding${flags.length === 1 ? '' : 's'}, ${exposure} rupees at stake on an invoice of ${invoiceValue}`);
  step('act', 'draft the dispute message and the payment advice');

  return {
    invoice_no: invoice.invoice_no || null,
    supplier: invoice.supplier || null,
    invoice_value: invoiceValue,
    exposure,
    exposure_pct: invoiceValue ? round2((exposure / invoiceValue) * 100) : 0,
    counts: bySeverity,
    flags: flags.sort((a, b) => b.rupees - a.rupees),
    trace,
    clean: flags.length === 0,
  };
}

export function paymentAdvice(result) {
  const pay = round2(Math.max(0, result.invoice_value - result.exposure));
  return {
    hold: result.exposure,
    pay,
    note: result.clean
      ? 'No discrepancies found. Release the full amount.'
      : `Release ${pay} now and hold ${result.exposure} until the flagged lines are corrected.`,
  };
}
