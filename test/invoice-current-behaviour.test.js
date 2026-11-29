var test = require('node:test');
var assert = require('node:assert/strict');

var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

test('invoice uses the same HSN GST slab and total as order pricing', function () {
  var line = {
    id: 1,
    name: 'Rice',
    sku: 'RICE-1',
    hsn: '1006',
    price: 1000,
    qty: 1
  };

  var billed = pricing.computeTotals([line], '');
  var invoiced = invoice.computeInvoiceFigures({ items: [line] });

  assert.equal(billed.tax, 50);
  assert.equal(billed.total, 1050);
  assert.equal(billed.lines[0].gstPercent, 5);
  assert.equal(invoiced.tax, billed.tax);
  assert.equal(invoiced.total, billed.total);
  assert.equal(invoiced.rows[0].gstPercent, billed.lines[0].gstPercent);
  assert.equal(invoiced.rows[0].lineTax, billed.lines[0].tax);
});

test('invoice applies the same capped coupon discount and post-discount GST as order pricing', function () {
  var line = {
    id: 2,
    name: 'Packaged goods',
    hsn: '0902',
    price: 2000,
    qty: 1
  };

  var billed = pricing.computeTotals([line], 'SAVE10');
  var invoiced = invoice.computeInvoiceFigures({ items: [line], coupon: 'SAVE10' });

  assert.equal(billed.discount, 150);
  assert.equal(billed.tax, 333);
  assert.equal(billed.total, 2183);
  assert.equal(invoiced.discount, billed.discount);
  assert.equal(invoiced.tax, billed.tax);
  assert.equal(invoiced.total, billed.total);
});

test('invoice interprets decimal gstRate the same way as order pricing', function () {
  var line = {
    id: 3,
    name: 'Five percent item',
    gstRate: 0.05,
    price: 1000,
    qty: 1
  };

  var billed = pricing.computeTotals([line], '');
  var invoiced = invoice.computeInvoiceFigures({ items: [line] });

  assert.equal(billed.lines[0].gstPercent, 5);
  assert.equal(billed.tax, 50);
  assert.equal(billed.total, 1050);
  assert.equal(invoiced.rows[0].gstPercent, billed.lines[0].gstPercent);
  assert.equal(invoiced.tax, billed.tax);
  assert.equal(invoiced.total, billed.total);
});

test('invoice GST total equals the sum of its rounded line GST amounts and billed tax', function () {
  var lines = [
    { id: 4, name: 'Small item A', price: 0.03, qty: 1 },
    { id: 5, name: 'Small item B', price: 0.03, qty: 1 }
  ];

  var billed = pricing.computeTotals(lines, '');
  var invoiced = invoice.computeInvoiceFigures({ items: lines });

  assert.equal(billed.tax, 0.02);
  assert.equal(billed.total, 0.08);
  assert.deepEqual(invoiced.rows.map(function (row) { return row.lineTax; }), [0.01, 0.01]);
  assert.equal(invoiced.tax, billed.tax);
  assert.equal(invoiced.tax, invoiced.rows.reduce(function (sum, row) { return sum + row.lineTax; }, 0));
  assert.equal(invoiced.total, billed.total);
});

test('rendered invoice shows billed totals and no reconciliation warning when figures match', function () {
  var html = invoice.render({
    id: 1001,
    date: '2026-11-29',
    status: 'completed',
    items: [{ id: 6, name: 'Rice', sku: 'RICE-1', hsn: '1006', price: 1000, qty: 1 }],
    subtotal: 1000,
    discount: 0,
    tax: 50,
    total: 1050
  });

  assert.match(html, /<td class="r">5%<\/td>/);
  assert.match(html, /₹50\.00/);
  assert.match(html, /Invoice Total<\/td><td class="r">₹1050\.00/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});
