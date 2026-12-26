# Kanakku

**The invoice auditor your shop never had.** An AI agent that reads a supplier invoice, checks every line against
the rate the shop agreed and what it paid last time, prices the difference in rupees, and drafts the message that
gets it fixed.

Built solo for the **Cosmicraft Labs AI Agent Hackathon 2026**.

- Live app: https://kanakku-audit.netlify.app/
- Demo video (1:32): https://github.com/Aathi-27/kanakku/releases/download/v1.0/kanakku-demo-web.mp4

## The problem

A kirana or hardware shop buys on credit from three or four suppliers. The invoice arrives with the goods, the owner
signs it and pays at month end. Nobody re-adds the lines, nobody remembers last month's rate, and nobody checks
whether the GST slab is right. Rates creep by a few percent, quantities get padded, an item is billed twice. Each
line is small; the month is not.

Billing software does not help. Tally and Vyapar record what you type into them. They do not know what rate you
agreed with that supplier or what he charged you last week, so they cannot tell you the invoice is wrong.

## What the agent does

1. **Reads** the invoice: a sample from the shop's own books, or loose text pasted from WhatsApp. Loose text goes
   through the model, which only turns it into structured lines.
2. **Plans** the checks it will run, and shows the plan.
3. **Calls tools**: the agreed rate card, the shop's purchase history, the delivery note.
4. **Decides** severity for each finding and prices it in rupees.
5. **Acts**: a dispute message in English or Tamil, ready for WhatsApp, and a payment advice that releases the
   undisputed amount and holds exactly the disputed one.

## Why the numbers are trustworthy

The model never computes a rupee figure. `engine.mjs` is a deterministic reconciliation engine and every figure on
screen comes from it:

| Check | What it catches |
|---|---|
| `RATE_ABOVE_CARD` | rate above the agreed rate card, priced per unit |
| `RATE_JUMP` | rate above what was paid on the last invoice for the same item |
| `QTY_MISMATCH` | quantity billed above the delivery note |
| `LINE_MATH` | quantity x rate that does not equal the amount charged |
| `TAX_WRONG` | GST slab different from the item's slab |
| `DUPLICATE` | the same item at the same rate billed twice |
| `TOTAL_MATH` | invoice total that does not equal lines plus tax |
| `UNKNOWN_ITEM` | no agreed rate and no history, so the rate cannot be checked |

An item the delivery note never mentions is treated as unknown, not as zero arrived. A missing row is not evidence
that nothing arrived.

## The model's part

`netlify/functions/agent.mjs` is the only place the model is used:

- `mode: "extract"` turns pasted invoice text into structured lines.
- `mode: "draft"` writes the WhatsApp dispute message, in English or Tamil, from the engine's findings. The prompt
  forbids inventing any number, item or date.

If the key is missing or the model is down, the app still audits and falls back to a template message. The audit is
the product; the model is the pen.

## Run it locally

```bash
node tests/engine.test.mjs      # 13 tests, no dependencies
python3 -m http.server 8080     # then open http://localhost:8080
```

The page works as a static file: the audit runs in the browser, and the function is only needed for drafting and
for reading loose text.

## Layout

```
index.html            one page, no framework, no build step
styles.css
app.js                UI and agent orchestration
engine.mjs            deterministic reconciliation engine
samples.mjs           rate card, purchase history, three sample invoices
netlify/functions/agent.mjs   model calls (extract, draft)
tests/engine.test.mjs 13 tests
```

## Sample invoices

| Sample | What is planted | Exposure |
|---|---|---|
| Sri Balaji Traders INV-1219 | nothing, a clean control | ₹0.00 |
| Murugan Wholesale INV-4471 | rates crept above card and above last paid, one wrong GST slab | ₹1,014.88 on ₹15,266 |
| Anand Stores INV-8802 | padded quantity against the delivery note, duplicate line, line arithmetic, total off | ₹4,697.26 on ₹12,818 |

## Limits, honestly

- Extraction from a photographed invoice is not in this build; the input is a sample from the shop's books or
  pasted text. The engine and the agent loop do not change when OCR is added.
- The rate card and purchase history are seeded from the shop's own records; there is no supplier integration.
- Tamil drafting is model-written and reviewed by hand; a shopkeeper would want to edit the wording before sending.
