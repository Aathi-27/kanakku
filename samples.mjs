export const rateCard = [
  { sku: 'AATA',   name: 'Wheat flour 10kg',    unit: 'bag',  rate: 380,  gst: 5 },
  { sku: 'OIL5',   name: 'Sunflower oil 5L',    unit: 'can',  rate: 720,  gst: 5 },
  { sku: 'SUGAR',  name: 'Sugar 50kg',          unit: 'bag',  rate: 2250, gst: 5 },
  { sku: 'RICE25', name: 'Ponni rice 25kg',     unit: 'bag',  rate: 1450, gst: 5 },
  { sku: 'DAL1',   name: 'Toor dal 1kg',        unit: 'kg',   rate: 165,  gst: 5 },
  { sku: 'TEA500', name: 'Tea powder 500g',     unit: 'pack', rate: 210,  gst: 5 },
  { sku: 'SOAP',   name: 'Bath soap 4-pack',    unit: 'pack', rate: 140,  gst: 18 },
  { sku: 'DET1',   name: 'Detergent 1kg',       unit: 'pack', rate: 96,   gst: 18 },
];

export const history = [
  { invoice_no: 'INV-0912', date: '2026-12-05', lines: [
    { sku: 'AATA', qty: 10, rate: 380, description: 'Wheat flour 10kg' },
    { sku: 'OIL5', qty: 4, rate: 715, description: 'Sunflower oil 5L' },
    { sku: 'SUGAR', qty: 2, rate: 2250, description: 'Sugar 50kg' },
    { sku: 'RICE25', qty: 5, rate: 1450, description: 'Ponni rice 25kg' },
    { sku: 'DAL1', qty: 10, rate: 165, description: 'Toor dal 1kg' },
    { sku: 'TEA500', qty: 6, rate: 210, description: 'Tea powder 500g' },
    { sku: 'SOAP', qty: 4, rate: 140, description: 'Bath soap 4-pack' },
    { sku: 'DET1', qty: 6, rate: 96, description: 'Detergent 1kg' },
  ]},
];

export const samples = [
  {
    id: 'clean',
    name: 'Sri Balaji Traders · INV-1219',
    meta: '19 Dec · 6 items · every line correct',
    invoice: { invoice_no: 'INV-1219', supplier: 'Sri Balaji Traders', date: '2026-12-19', total: 8272.24, lines: [
      { sku: 'AATA',   description: 'Wheat flour 10kg', qty: 5,  rate: 380,  amount: 1900, tax_rate: 5 },
      { sku: 'OIL5',   description: 'Sunflower oil 5L', qty: 2,  rate: 720,  amount: 1440, tax_rate: 5 },
      { sku: 'SUGAR',  description: 'Sugar 50kg',       qty: 1,  rate: 2250, amount: 2250, tax_rate: 5 },
      { sku: 'DAL1',   description: 'Toor dal 1kg',     qty: 10, rate: 165,  amount: 1650, tax_rate: 5 },
      { sku: 'SOAP',   description: 'Bath soap 4-pack', qty: 2,  rate: 140,  amount: 280,  tax_rate: 18 },
      { sku: 'DET1',   description: 'Detergent 1kg',    qty: 3,  rate: 96,   amount: 288,  tax_rate: 18 },
    ]},
    deliveryNote: null,
  },
  {
    id: 'creep',
    name: 'Murugan Wholesale · INV-4471',
    meta: '22 Dec · rates crept, one wrong GST slab',
    invoice: { invoice_no: 'INV-4471', supplier: 'Murugan Wholesale', date: '2026-12-22', total: 16102.10, lines: [
      { sku: 'AATA',   description: 'Wheat flour 10kg', qty: 6, rate: 410,  amount: 2460, tax_rate: 5 },
      { sku: 'OIL5',   description: 'Sunflower oil 5L', qty: 4, rate: 790,  amount: 3160, tax_rate: 5 },
      { sku: 'RICE25', description: 'Ponni rice 25kg',  qty: 5, rate: 1450, amount: 7250, tax_rate: 5 },
      { sku: 'TEA500', description: 'Tea powder 500g',  qty: 6, rate: 210,  amount: 1260, tax_rate: 5 },
      { sku: 'SOAP',   description: 'Bath soap 4-pack', qty: 4, rate: 140,  amount: 560,  tax_rate: 18 },
      { sku: 'DET1',   description: 'Detergent 1kg',    qty: 6, rate: 96,   amount: 576,  tax_rate: 5 },
    ]},
    deliveryNote: null,
  },
  {
    id: 'padded',
    name: 'Anand Stores · INV-8802',
    meta: '24 Dec · padded quantity, a duplicate line, total off',
    invoice: { invoice_no: 'INV-8802', supplier: 'Anand Stores', date: '2026-12-24', total: 13700.00, lines: [
      { sku: 'AATA',   description: 'Wheat flour 10kg', qty: 5,  rate: 380,  amount: 1900, tax_rate: 5 },
      { sku: 'SUGAR',  description: 'Sugar 50kg',       qty: 3,  rate: 2250, amount: 6750, tax_rate: 5 },
      { sku: 'DAL1',   description: 'Toor dal 1kg',     qty: 10, rate: 165,  amount: 1700, tax_rate: 5 },
      { sku: 'AATA',   description: 'Wheat flour 10kg', qty: 5,  rate: 380,  amount: 1900, tax_rate: 5 },
      { sku: 'SOAP',   description: 'Bath soap 4-pack', qty: 2,  rate: 140,  amount: 280,  tax_rate: 18 },
      { sku: 'DET1',   description: 'Detergent 1kg',    qty: 3,  rate: 96,   amount: 288,  tax_rate: 18 },
    ]},
    deliveryNote: { lines: [ { sku: 'AATA', qty: 5 }, { sku: 'SUGAR', qty: 2 }, { sku: 'DAL1', qty: 8 } ] },
  },
];
