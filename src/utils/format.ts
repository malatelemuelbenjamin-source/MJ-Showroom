import { jsPDF } from 'jspdf';
import type { Timestamp } from 'firebase/firestore';
import type { BusinessSettings, Quotation } from '../types';

export function formatCurrency(amount: number | null | undefined, currency = 'PHP'): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return 'Request a Quote';
  }
  const symbol = currency === 'PHP' ? '₱' : `${currency} `;
  return `${symbol}${Number(amount).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function generateReferenceNumber(prefix: string): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${y}${m}${d}-${rand}`;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export function sanitizeExternalUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function formatTimestamp(ts?: Timestamp | null): string {
  if (!ts) return '—';
  try {
    const date = typeof ts.toDate === 'function' ? ts.toDate() : new Date(String(ts));
    return date.toLocaleDateString('en-PH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '—';
  }
}

export function formatTimestampDateTime(ts?: Timestamp | null): string {
  if (!ts) return '—';
  try {
    const date = typeof ts.toDate === 'function' ? ts.toDate() : new Date(String(ts));
    return date.toLocaleString('en-PH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export function getMonthKey(ts?: Timestamp | null): string {
  if (!ts) return '';
  try {
    const date = typeof ts.toDate === 'function' ? ts.toDate() : new Date(String(ts));
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  } catch {
    return '';
  }
}

export function buildSlotKey(date: string, time: string): string {
  return `${date.replace(/[^0-9-]/g, '')}_${time.replace(/[^0-9]/g, '')}`;
}

export function exportRowsToCsv(filename: string, headers: string[], rows: (string | number | null | undefined)[][]): void {
  const escapeCell = (val: string | number | null | undefined): string => {
    const str = val === null || val === undefined ? '' : String(val);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportQuotationPdf(quotation: Quotation, settings: BusinessSettings): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 44;
  let y = 48;

  // Header band
  doc.setFillColor(17, 17, 17);
  doc.rect(0, 0, pageWidth, 92, 'F');
  doc.setTextColor(212, 175, 55);
  doc.setFont('times', 'bold');
  doc.setFontSize(18);
  doc.text(settings.businessName.toUpperCase(), margin, 40);
  doc.setTextColor(235, 232, 224);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(settings.tagline, margin, 58);
  doc.text(
    `Tel: ${settings.phone}${settings.email ? `  |  Email: ${settings.email}` : ''}`,
    margin,
    74
  );

  y = 122;
  doc.setTextColor(17, 17, 17);
  doc.setFont('times', 'bold');
  doc.setFontSize(16);
  doc.text('OFFICIAL QUOTATION', margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(80, 80, 80);
  doc.text(`Quotation Ref: ${quotation.referenceNumber}`, pageWidth - margin, y - 6, { align: 'right' });
  doc.text(`Status: ${quotation.status}`, pageWidth - margin, y + 8, { align: 'right' });
  if (quotation.validityDate) {
    doc.text(`Valid Until: ${quotation.validityDate}`, pageWidth - margin, y + 22, { align: 'right' });
  }

  y += 32;
  doc.setDrawColor(212, 175, 55);
  doc.setLineWidth(1);
  doc.line(margin, y, pageWidth - margin, y);

  y += 22;
  doc.setTextColor(17, 17, 17);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('PREPARED FOR:', margin, y);
  doc.setFont('helvetica', 'normal');
  doc.text(quotation.customerName, margin, y + 15);
  doc.text(`${quotation.customerPhone}  |  ${quotation.customerEmail}`, margin, y + 29);

  doc.setFont('helvetica', 'bold');
  doc.text('PROJECT / ITEM:', pageWidth / 2, y);
  doc.setFont('helvetica', 'normal');
  const subject = quotation.productName || quotation.serviceName || `${quotation.itemType} Request`;
  doc.text(subject, pageWidth / 2, y + 15);
  doc.text(`Qty: ${quotation.quantity}${quotation.preferredDimensions ? `  |  ${quotation.preferredDimensions}` : ''}`, pageWidth / 2, y + 29);

  y += 58;
  // Table Header
  doc.setFillColor(248, 246, 240);
  doc.rect(margin, y, pageWidth - margin * 2, 24, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(17, 17, 17);
  doc.text('Description', margin + 8, y + 16);
  doc.text('Qty', pageWidth - margin - 180, y + 16, { align: 'right' });
  doc.text('Unit Price', pageWidth - margin - 95, y + 16, { align: 'right' });
  doc.text('Amount', pageWidth - margin - 8, y + 16, { align: 'right' });
  y += 34;

  const items = quotation.items && quotation.items.length > 0 ? quotation.items : [];
  doc.setFont('helvetica', 'normal');
  if (items.length === 0) {
    doc.setTextColor(100, 100, 100);
    doc.text('Quotation line items are currently being finalized.', margin + 8, y);
    y += 22;
  } else {
    for (const item of items) {
      if (y > 720) {
        doc.addPage();
        y = 50;
      }
      doc.setTextColor(37, 37, 37);
      const wrapped = doc.splitTextToSize(item.description, 260);
      doc.text(wrapped, margin + 8, y);
      doc.text(String(item.quantity), pageWidth - margin - 180, y, { align: 'right' });
      doc.text(`PHP ${item.unitPrice.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`, pageWidth - margin - 95, y, { align: 'right' });
      doc.text(`PHP ${item.total.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`, pageWidth - margin - 8, y, { align: 'right' });
      y += Math.max(20, wrapped.length * 14 + 6);
      doc.setDrawColor(235, 232, 224);
      doc.line(margin, y - 6, pageWidth - margin, y - 6);
    }
  }

  y += 14;
  const summaryX = pageWidth - margin - 185;
  const drawSummaryRow = (label: string, val: number, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? 11 : 9.5);
    doc.setTextColor(bold ? 17 : 70, bold ? 17 : 70, bold ? 17 : 70);
    doc.text(label, summaryX, y);
    doc.text(`PHP ${val.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`, pageWidth - margin - 8, y, {
      align: 'right',
    });
    y += bold ? 22 : 16;
  };

  drawSummaryRow('Subtotal:', quotation.subtotal ?? 0);
  if ((quotation.laborCost ?? 0) > 0) drawSummaryRow('Labor Cost:', quotation.laborCost ?? 0);
  if ((quotation.additionalCharges ?? 0) > 0) drawSummaryRow('Additional Charges:', quotation.additionalCharges ?? 0);
  if ((quotation.discount ?? 0) > 0) drawSummaryRow('Discount:', -(quotation.discount ?? 0));
  doc.setDrawColor(17, 17, 17);
  doc.line(summaryX, y - 8, pageWidth - margin, y - 8);
  y += 4;
  drawSummaryRow('TOTAL AMOUNT:', quotation.totalAmount ?? 0, true);

  y += 16;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(17, 17, 17);
  doc.text('Terms & Conditions:', margin, y);
  y += 14;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(80, 80, 80);
  const terms =
    quotation.termsAndConditions ||
    '1. Customer acceptance of this quotation confirms project scope approval and does not constitute payment confirmation.\n2. Final production or site schedule begins upon verified downpayment receipt recorded by MJ Golden Home’s.\n3. Prices remain valid until the specified validity date.';
  const wrappedTerms = doc.splitTextToSize(terms, pageWidth - margin * 2);
  doc.text(wrappedTerms, margin, y);

  doc.save(`${quotation.referenceNumber}.pdf`);
}
