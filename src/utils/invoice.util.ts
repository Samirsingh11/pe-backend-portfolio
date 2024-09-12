import { join } from 'path';
import { DateTime } from 'luxon';

const fs = require('fs');
const PDFDocument = require('pdfkit');
const { Base64Encode } = require('base64-stream');

export default async function createInvoice(invoice) {
  const doc = new PDFDocument({ size: 'A4', margin: 50 });

  generateHeader(doc);
  generateInvoiceInformation(doc, invoice);
  generateInvoiceTable(doc, invoice);
  generateFooter(doc);

  doc.end();

  let finalString = '';
  const stream = doc.pipe(new Base64Encode());
  await new Promise<void>((resolve, reject) => {
    stream.on('data', async function (chunk) {
      finalString += chunk;
    });

    return stream.on('close', function async() {
      resolve();
    });
  });

  return finalString;
}

function generateHeader(doc) {
  doc
    .image('yap_logo.png', 50, 45, { width: 50 })
    .fillColor('#000000')
    .fontSize(10)
    .font('Helvetica-Bold')
    .text('YAP APP', 50, 60, { align: 'right' })
    .font('Helvetica')
    .fontSize(10)
    .text('WZ-106B, Street No. 13, Guru Nanak Nagar, MBS', 300, 75, {
      align: 'right',
    })
    .text('Nagar, New Delhi - 110018, Delhi, India', 300, 90, {
      align: 'right',
    })
    .text('E-Mail: team@portfolio.example.invalid', 300, 105, { align: 'right' })
    .moveDown();
}

function generateInvoiceInformation(doc, invoice) {
  doc
    .fillColor('#000000')
    .fontSize(16)
    .font('Helvetica-Bold')
    .text('Tax Invoice', 50, 180)
    .font('Helvetica')
    .fontSize(10)
    .strokeColor('#aaaaaa')
    .lineWidth(1)
    .moveTo(50, 205)
    .lineTo(550, 205)
    .stroke()
    .text('Invoice Number:', 50, 220)
    .text(invoice.invoice_number, 150, 220)
    .text('Invoice Date:', 50, 240)
    .text(formatDate(invoice.invoice_date), 150, 240)
    .text(invoice.shipping.name, 350, 220)
    .text(`Phone: ${invoice.shipping.phone_number}`, 350, 240)
    .text(`${invoice.shipping.city}, ${invoice.shipping.state}`, 350, 260)
    .strokeColor('#aaaaaa')
    .lineWidth(1)
    .moveTo(50, 285)
    .lineTo(550, 285)
    .stroke()
    .moveDown();
}

function generateInvoiceTable(doc, invoice) {
  const invoiceTableTop = 330;
  let i;

  doc.font('Helvetica-Bold');
  generateTableRow(
    doc,
    invoiceTableTop,
    'Item',
    'Description',
    'Unit Cost',
    'Quantity',
    'Line Total',
  );
  generateHr(doc, invoiceTableTop + 20);
  doc.font('Helvetica');

  for (i = 0; i < invoice.items.length; i++) {
    const item = invoice.items[i];
    const position = invoiceTableTop + (i + 1) * 30;

    console.log({ amt: item.amount * ((100 - 3.81) / 100) });
    generateTableRow(
      doc,
      position,
      item.item,
      item.description,
      formatCurrency(item.amount * ((100 - 3.81) / 100)),
      1,
      formatCurrency(item.amount * ((100 - 3.81) / 100)),
    );

    generateHr(doc, position + 20);
  }

  const subtotalPosition = invoiceTableTop + (i + 1) * 30;
  generateTableRow(
    doc,
    subtotalPosition,
    '',
    '',
    'Taxable Amount',
    '',
    formatCurrency(invoice.subtotal),
  );

  const totalPosition = subtotalPosition + 25;
  doc.font('Helvetica-Bold');
  generateTableRow(
    doc,
    totalPosition,
    '',
    '',
    'Invoice Total',
    '',
    formatCurrency(220169),
  );
  doc.font('Helvetica');
}

function generateFooter(doc) {
  doc
    .fontSize(10)
    .text('For Yap App', 480, 700)
    .text(
      'This is an electronically generated invoice, no signature is required.',
      50,
      750,
      { align: 'center', width: 500 },
    );
}

function generateTableRow(
  doc,
  y,
  item,
  description,
  unitCost,
  quantity,
  lineTotal,
) {
  doc
    .fontSize(10)
    .text(item, 50, y)
    .text(description, 150, y)
    .text(unitCost, 350, y, { width: 90, align: 'right' })
    .text(quantity, 440, y, { width: 90, align: 'right' })
    .text(lineTotal, 0, y, { align: 'right' });
}

function generateHr(doc, y) {
  doc.strokeColor('#aaaaaa').lineWidth(1).moveTo(50, y).lineTo(550, y).stroke();
}

function formatCurrency(cents) {
  return `Rs. ${(cents / 100).toFixed(2)}`;
}

function formatDate(date) {
  return DateTime.fromISO(date.toISOString())
    .setZone('Asia/Kolkata')
    .toFormat('dd-MM-yyyy hh:mm a');
}
