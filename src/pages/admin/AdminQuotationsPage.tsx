import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  FolderPlus,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useShowroom } from '../../context/ShowroomContext';
import { useUiFeedback } from '../../components/common/UiPrimitives';
import {
  convertQuotationToProject,
  fetchAllQuotations,
  saveAdminQuotation,
} from '../../services/firestoreService';
import type { Quotation, QuotationLineItem, QuotationStatus } from '../../types';
import {
  exportQuotationPdf,
  formatCurrency,
  formatTimestampDateTime,
  sanitizeExternalUrl,
} from '../../utils/format';

const STATUS_OPTIONS: QuotationStatus[] = [
  'Pending',
  'Under Review',
  'Preparing',
  'Sent',
  'Accepted',
  'Declined',
  'Expired',
  'Converted to Project',
];

const EDITABLE_STATUSES: QuotationStatus[] = [
  'Pending',
  'Under Review',
  'Preparing',
  'Sent',
  'Expired',
];

const DEFAULT_TERMS =
  '1. Customer acceptance of this quotation confirms project scope approval and does not constitute payment confirmation.\n2. Final production or site schedule begins upon verified downpayment receipt recorded by MJ Golden Home’s.\n3. Prices remain valid until the specified validity date.';

function defaultValidityDate(days = 14): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + days);
  return dt.toISOString().slice(0, 10);
}

function statusStyle(status: QuotationStatus): string {
  switch (status) {
    case 'Pending':
      return 'bg-amber-50 text-amber-900 border-amber-200';
    case 'Under Review':
    case 'Preparing':
      return 'bg-sky-50 text-sky-900 border-sky-200';
    case 'Sent':
      return 'bg-[#F8F6F0] text-[#111111] border-[#D4AF37]/50';
    case 'Accepted':
    case 'Converted to Project':
      return 'bg-emerald-50 text-emerald-900 border-emerald-200';
    case 'Declined':
    case 'Expired':
      return 'bg-red-50 text-red-900 border-red-200';
    default:
      return 'bg-neutral-100 text-neutral-800 border-neutral-200';
  }
}

export function AdminQuotationsPage() {
  const { user, role } = useAuth();
  const { settings } = useShowroom();
  const { notify } = useUiFeedback();

  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Editor modal state
  const [selected, setSelected] = useState<Quotation | null>(null);
  const [items, setItems] = useState<QuotationLineItem[]>([]);
  const [laborCost, setLaborCost] = useState<number>(0);
  const [additionalCharges, setAdditionalCharges] = useState<number>(0);
  const [discount, setDiscount] = useState<number>(0);
  const [validityDate, setValidityDate] = useState<string>('');
  const [termsAndConditions, setTermsAndConditions] = useState<string>(DEFAULT_TERMS);
  const [adminNotes, setAdminNotes] = useState<string>('');
  const [editStatus, setEditStatus] = useState<QuotationStatus>('Preparing');
  const [saving, setSaving] = useState(false);

  // Convert-to-project modal state
  const [convertTarget, setConvertTarget] = useState<Quotation | null>(null);
  const [projectName, setProjectName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [targetCompletionDate, setTargetCompletionDate] = useState('');
  const [converting, setConverting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const list = await fetchAllQuotations();
      setQuotations(list);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load quotations.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const openEditor = (q: Quotation) => {
    setSelected(q);
    if (q.items && q.items.length > 0) {
      setItems(q.items.map((item) => ({ ...item })));
    } else {
      const baseDesc =
        q.productName ||
        q.serviceName ||
        `${q.itemType} Request${q.preferredDimensions ? ` (${q.preferredDimensions})` : ''}`;
      setItems([
        {
          description: baseDesc,
          quantity: Math.max(1, Number(q.quantity || 1)),
          unitPrice: 0,
          total: 0,
        },
      ]);
    }
    setLaborCost(Number(q.laborCost ?? 0));
    setAdditionalCharges(Number(q.additionalCharges ?? 0));
    setDiscount(Number(q.discount ?? 0));
    setValidityDate(q.validityDate || defaultValidityDate(settings.quotationValidityDays || 14));
    setTermsAndConditions(q.termsAndConditions || DEFAULT_TERMS);
    setAdminNotes(q.adminNotes || '');
    setEditStatus(EDITABLE_STATUSES.includes(q.status) ? q.status : 'Sent');
  };

  const openConvertModal = (q: Quotation) => {
    setConvertTarget(q);
    setProjectName(
      `${q.customerName} — ${q.productName || q.serviceName || `${q.itemType} Fabrication`}`
    );
    const today = new Date().toISOString().slice(0, 10);
    const future = new Date();
    future.setDate(future.getDate() + 30);
    setStartDate(today);
    setTargetCompletionDate(future.toISOString().slice(0, 10));
  };

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0), 0),
    [items]
  );
  const totalAmount = useMemo(
    () => Math.max(0, subtotal + Number(laborCost || 0) + Number(additionalCharges || 0) - Number(discount || 0)),
    [subtotal, laborCost, additionalCharges, discount]
  );

  const updateLineItem = (index: number, patch: Partial<QuotationLineItem>) => {
    setItems((prev) =>
      prev.map((row, idx) => {
        if (idx !== index) return row;
        const nextQty = patch.quantity !== undefined ? Math.max(1, Number(patch.quantity) || 1) : row.quantity;
        const nextUnit = patch.unitPrice !== undefined ? Math.max(0, Number(patch.unitPrice) || 0) : row.unitPrice;
        return {
          ...row,
          ...patch,
          quantity: nextQty,
          unitPrice: nextUnit,
          total: nextQty * nextUnit,
        };
      })
    );
  };

  const addLineItem = () => {
    setItems((prev) => [...prev, { description: '', quantity: 1, unitPrice: 0, total: 0 }]);
  };

  const removeLineItem = (index: number) => {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSaveQuotation = async (targetStatus?: QuotationStatus) => {
    if (!selected || !user) return;
    const cleanedItems = items
      .filter((it) => it.description.trim().length > 0)
      .map((it) => ({
        description: it.description.trim(),
        quantity: Math.max(1, Number(it.quantity) || 1),
        unitPrice: Math.max(0, Number(it.unitPrice) || 0),
        total: Math.max(1, Number(it.quantity) || 1) * Math.max(0, Number(it.unitPrice) || 0),
      }));

    if (cleanedItems.length === 0) {
      notify('Add at least one line item with a description before saving.', 'error');
      return;
    }

    const finalStatus = targetStatus ?? editStatus;
    setSaving(true);
    try {
      await saveAdminQuotation({
        quotation: selected,
        items: cleanedItems,
        laborCost: Math.max(0, Number(laborCost) || 0),
        additionalCharges: Math.max(0, Number(additionalCharges) || 0),
        discount: Math.max(0, Number(discount) || 0),
        validityDate,
        termsAndConditions,
        adminNotes,
        status: finalStatus,
        actor: { uid: user.uid, email: user.email || '', role },
      });
      notify(
        finalStatus === 'Sent'
          ? `Quotation ${selected.referenceNumber} saved and sent to customer.`
          : `Quotation ${selected.referenceNumber} updated (${finalStatus}).`,
        'success'
      );
      setSelected(null);
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save quotation.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConvertProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!convertTarget || !user) return;
    if (!projectName.trim()) {
      notify('Please enter a project name.', 'error');
      return;
    }
    setConverting(true);
    try {
      await convertQuotationToProject(
        convertTarget,
        {
          projectName: projectName.trim(),
          startDate,
          targetCompletionDate,
        },
        { uid: user.uid, email: user.email || '', role }
      );
      notify(`Quotation ${convertTarget.referenceNumber} converted into an active project.`, 'success');
      setConvertTarget(null);
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to convert quotation.', 'error');
    } finally {
      setConverting(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return quotations.filter((item) => {
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.referenceNumber.toLowerCase().includes(q) ||
        item.customerName.toLowerCase().includes(q) ||
        item.customerEmail.toLowerCase().includes(q) ||
        (item.productName || '').toLowerCase().includes(q) ||
        (item.serviceName || '').toLowerCase().includes(q)
      );
    });
  }, [quotations, search, statusFilter]);

  const counts = useMemo(() => {
    const pending = quotations.filter((q) => q.status === 'Pending' || q.status === 'Under Review' || q.status === 'Preparing').length;
    const sent = quotations.filter((q) => q.status === 'Sent').length;
    const accepted = quotations.filter((q) => q.status === 'Accepted').length;
    const converted = quotations.filter((q) => q.status === 'Converted to Project').length;
    return { pending, sent, accepted, converted };
  }, [quotations]);

  const previewQuotationForPdf = (): Quotation | null => {
    if (!selected) return null;
    return {
      ...selected,
      items,
      subtotal,
      laborCost,
      additionalCharges,
      discount,
      totalAmount,
      validityDate,
      termsAndConditions,
      status: editStatus,
    };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-[#B08D26] font-medium">Quotation Workbench</p>
          <h1 className="font-serif text-3xl text-[#111111] mt-1">Quotations & Proposals</h1>
          <p className="text-xs text-[#252525]/70 mt-1">
            Prepare itemized PHP proposals, export PDFs, and convert client-accepted quotes into tracked projects.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex items-center gap-2 px-4 py-2 border border-[#111111]/15 bg-white text-xs font-medium text-[#111111] hover:bg-[#F8F6F0] self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Awaiting Quote', value: counts.pending },
          { label: 'Sent to Client', value: counts.sent },
          { label: 'Accepted (Ready to Convert)', value: counts.accepted },
          { label: 'Converted to Projects', value: counts.converted },
        ].map((card) => (
          <div key={card.label} className="bg-white border border-[#111111]/10 p-4">
            <p className="text-[11px] uppercase tracking-wider text-[#252525]/60">{card.label}</p>
            <p className="font-serif text-2xl text-[#111111] mt-1 tabular-nums">{card.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#111111]/10 p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#252525]/40 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by reference #, customer name, email, or item..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-[#111111]/15 focus:outline-none focus:border-[#D4AF37]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-[#111111]/15 bg-white focus:outline-none focus:border-[#D4AF37]"
        >
          <option value="ALL">All Statuses ({quotations.length})</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#111111]/10 overflow-x-auto">
        {loading ? (
          <div className="p-10 text-center text-xs text-[#252525]/60">Loading quotation requests...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <FileText className="w-8 h-8 text-[#252525]/30 mx-auto" />
            <p className="text-sm text-[#111111] font-medium">No quotation records match your filter</p>
            <p className="text-xs text-[#252525]/60">
              Customer requests submitted through the showroom Request a Quotation form appear here automatically.
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F8F6F0] border-b border-[#111111]/10 text-[11px] uppercase tracking-wider text-[#252525]/70">
                <th className="px-4 py-3 font-semibold">Reference</th>
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="px-4 py-3 font-semibold">Subject / Type</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Quoted Total</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#111111]/8">
              {filtered.map((q) => (
                <tr key={q.id} className="hover:bg-[#F8F6F0]/60 transition-colors">
                  <td className="px-4 py-3.5 align-top">
                    <p className="font-mono font-medium text-[#111111]">{q.referenceNumber}</p>
                    <p className="text-[11px] text-[#252525]/55 mt-0.5">{formatTimestampDateTime(q.createdAt)}</p>
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <p className="font-medium text-[#111111]">{q.customerName}</p>
                    <p className="text-[11px] text-[#252525]/65">{q.customerPhone} · {q.customerEmail}</p>
                    <p className="text-[11px] text-[#252525]/50">Prefers: {q.preferredContact}</p>
                  </td>
                  <td className="px-4 py-3.5 align-top max-w-xs">
                    <p className="font-medium text-[#111111] truncate">
                      {q.productName || q.serviceName || `${q.itemType} Request`}
                    </p>
                    <p className="text-[11px] text-[#252525]/65 line-clamp-2 mt-0.5">
                      Qty {q.quantity} {q.budgetRange ? `· Budget: ${q.budgetRange}` : ''} — {q.projectDescription}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <span className={`inline-block px-2 py-0.5 border text-[11px] font-medium ${statusStyle(q.status)}`}>
                      {q.status}
                    </span>
                    {q.validityDate && (
                      <p className="text-[11px] text-[#252525]/55 mt-1">Valid until {q.validityDate}</p>
                    )}
                  </td>
                  <td className="px-4 py-3.5 align-top text-right tabular-nums font-medium text-[#111111]">
                    {q.totalAmount ? formatCurrency(q.totalAmount, settings.currency) : '—'}
                  </td>
                  <td className="px-4 py-3.5 align-top text-right">
                    <div className="inline-flex flex-wrap justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditor(q)}
                        className="px-2.5 py-1.5 bg-[#111111] text-white text-[11px] font-medium hover:bg-[#252525]"
                      >
                        Prepare / Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => exportQuotationPdf(q, settings)}
                        className="px-2.5 py-1.5 border border-[#111111]/15 text-[#111111] hover:bg-[#F8F6F0]"
                        title="Export PDF"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      {q.status === 'Accepted' && !q.convertedProjectId && (
                        <button
                          type="button"
                          onClick={() => openConvertModal(q)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#D4AF37] text-[#111111] text-[11px] font-semibold hover:bg-[#E6C875]"
                        >
                          <FolderPlus className="w-3.5 h-3.5" /> Convert
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Formal Quotation Editor Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#111111]/15 max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl">
            <div className="px-6 py-4 bg-[#111111] text-white flex items-center justify-between gap-4 no-print">
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#E6C875]">Formal Quotation Editor</p>
                <h2 className="font-serif text-xl">{selected.referenceNumber} — {selected.customerName}</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const snap = previewQuotationForPdf();
                    if (snap) exportQuotationPdf(snap, settings);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-xs text-white"
                >
                  <Download className="w-3.5 h-3.5" /> PDF
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-xs text-white"
                >
                  <Printer className="w-3.5 h-3.5" /> Print
                </button>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="p-1.5 text-white/70 hover:text-white"
                  aria-label="Close modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto space-y-6 text-xs">
              {/* Customer Request Brief */}
              <div className="bg-[#F8F6F0] border border-[#111111]/10 p-4 grid sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <p className="text-[11px] uppercase tracking-wider text-[#B08D26] font-semibold">Client Details</p>
                  <p className="font-medium text-[#111111]">{selected.customerName}</p>
                  <p className="text-[#252525]/75">{selected.customerPhone} · {selected.customerEmail}</p>
                  <p className="text-[#252525]/65">Preferred Contact: {selected.preferredContact}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-[11px] uppercase tracking-wider text-[#B08D26] font-semibold">Request Specifications</p>
                  <p className="font-medium text-[#111111]">
                    {selected.itemType}: {selected.productName || selected.serviceName || 'Custom Build'} (Qty {selected.quantity})
                  </p>
                  {selected.preferredMaterial && <p className="text-[#252525]/75">Material: {selected.preferredMaterial}</p>}
                  {selected.preferredDimensions && <p className="text-[#252525]/75">Dimensions: {selected.preferredDimensions}</p>}
                  {selected.budgetRange && <p className="text-[#252525]/75">Budget Range: {selected.budgetRange}</p>}
                </div>
                <div className="sm:col-span-2 pt-2 border-t border-[#111111]/10">
                  <p className="text-[11px] uppercase tracking-wider text-[#252525]/60 mb-1">Client Brief & Notes</p>
                  <p className="text-[#252525]/85 whitespace-pre-wrap leading-relaxed">{selected.projectDescription}</p>
                  {selected.designPreferences && (
                    <p className="text-[#252525]/70 mt-1">Design Preferences: {selected.designPreferences}</p>
                  )}
                  {selected.customerDecisionNote && (
                    <p className="mt-2 p-2 bg-white border border-[#111111]/10 text-[#111111]">
                      <strong>Customer Decision Note:</strong> {selected.customerDecisionNote}
                    </p>
                  )}
                  {selected.referenceImageUrls && selected.referenceImageUrls.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {selected.referenceImageUrls.map((rawUrl, idx) => {
                        const safe = sanitizeExternalUrl(rawUrl);
                        if (!safe) return null;
                        return (
                          <a
                            key={idx}
                            href={safe}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#111111]/15 text-[#111111] hover:border-[#D4AF37]"
                          >
                            <ExternalLink className="w-3 h-3" /> Reference Photo {idx + 1}
                          </a>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Line Items */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif text-lg text-[#111111]">Itemized Breakdown</h3>
                  <button
                    type="button"
                    onClick={addLineItem}
                    className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#111111]/20 text-[#111111] hover:bg-[#F8F6F0] font-medium"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Line Item
                  </button>
                </div>

                <div className="space-y-2">
                  {items.map((row, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-[#F8F6F0]/60 p-2.5 border border-[#111111]/10">
                      <div className="col-span-12 sm:col-span-6">
                        <label className="block text-[10px] uppercase text-[#252525]/60 mb-0.5">Description</label>
                        <input
                          type="text"
                          value={row.description}
                          onChange={(e) => updateLineItem(idx, { description: e.target.value })}
                          placeholder="e.g., Custom Narra 8-Seater Dining Table"
                          className="w-full px-2.5 py-1.5 bg-white border border-[#111111]/15 focus:outline-none focus:border-[#D4AF37]"
                        />
                      </div>
                      <div className="col-span-4 sm:col-span-2">
                        <label className="block text-[10px] uppercase text-[#252525]/60 mb-0.5">Qty</label>
                        <input
                          type="number"
                          min={1}
                          value={row.quantity}
                          onChange={(e) => updateLineItem(idx, { quantity: Number(e.target.value) })}
                          className="w-full px-2.5 py-1.5 bg-white border border-[#111111]/15 tabular-nums"
                        />
                      </div>
                      <div className="col-span-5 sm:col-span-2">
                        <label className="block text-[10px] uppercase text-[#252525]/60 mb-0.5">Unit Price (PHP)</label>
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={row.unitPrice}
                          onChange={(e) => updateLineItem(idx, { unitPrice: Number(e.target.value) })}
                          className="w-full px-2.5 py-1.5 bg-white border border-[#111111]/15 tabular-nums"
                        />
                      </div>
                      <div className="col-span-3 sm:col-span-2 flex items-end justify-between gap-1">
                        <div className="text-right flex-1">
                          <span className="block text-[10px] uppercase text-[#252525]/60 mb-0.5">Line Total</span>
                          <span className="font-mono font-medium text-[#111111] tabular-nums">
                            {formatCurrency(row.quantity * row.unitPrice, settings.currency)}
                          </span>
                        </div>
                        {items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeLineItem(idx)}
                            className="p-1.5 text-red-700 hover:bg-red-50"
                            title="Remove item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Costs & Totals */}
              <div className="grid sm:grid-cols-2 gap-6 items-start">
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-[#111111] mb-1">Labor Cost (PHP)</label>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={laborCost}
                        onChange={(e) => setLaborCost(Number(e.target.value) || 0)}
                        className="w-full px-3 py-2 border border-[#111111]/15 tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#111111] mb-1">Additional Charges</label>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={additionalCharges}
                        onChange={(e) => setAdditionalCharges(Number(e.target.value) || 0)}
                        className="w-full px-3 py-2 border border-[#111111]/15 tabular-nums"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-[#111111] mb-1">Discount (PHP)</label>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={discount}
                        onChange={(e) => setDiscount(Number(e.target.value) || 0)}
                        className="w-full px-3 py-2 border border-[#111111]/15 tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#111111] mb-1">Validity Date</label>
                      <input
                        type="date"
                        value={validityDate}
                        onChange={(e) => setValidityDate(e.target.value)}
                        className="w-full px-3 py-2 border border-[#111111]/15"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#111111] mb-1">Quotation Status</label>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as QuotationStatus)}
                      className="w-full px-3 py-2 border border-[#111111]/15 bg-white"
                    >
                      {EDITABLE_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="bg-[#111111] text-white p-5 space-y-2.5">
                  <p className="text-[11px] uppercase tracking-[0.2em] text-[#E6C875]">Quotation Summary</p>
                  <div className="flex justify-between text-white/80 tabular-nums">
                    <span>Items Subtotal</span>
                    <span>{formatCurrency(subtotal, settings.currency)}</span>
                  </div>
                  <div className="flex justify-between text-white/80 tabular-nums">
                    <span>Labor Cost</span>
                    <span>{formatCurrency(laborCost, settings.currency)}</span>
                  </div>
                  <div className="flex justify-between text-white/80 tabular-nums">
                    <span>Additional Charges</span>
                    <span>{formatCurrency(additionalCharges, settings.currency)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-300 tabular-nums">
                    <span>Discount</span>
                    <span>- {formatCurrency(discount, settings.currency)}</span>
                  </div>
                  <div className="pt-3 border-t border-white/15 flex justify-between items-baseline">
                    <span className="text-xs uppercase tracking-wider text-[#E6C875]">Total Quoted</span>
                    <span className="font-serif text-2xl text-white tabular-nums">
                      {formatCurrency(totalAmount, settings.currency)}
                    </span>
                  </div>
                  <p className="text-[11px] text-white/55 pt-1">
                    Note: Acceptance confirms scope only. Payments must be recorded separately under Sales & Finance.
                  </p>
                </div>
              </div>

              {/* Terms & Internal Notes */}
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-[#111111] mb-1">
                    Terms & Conditions (Shown on PDF & Customer Portal)
                  </label>
                  <textarea
                    rows={4}
                    value={termsAndConditions}
                    onChange={(e) => setTermsAndConditions(e.target.value)}
                    className="w-full px-3 py-2 border border-[#111111]/15 focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#111111] mb-1">
                    Internal Admin Notes (Staff Only)
                  </label>
                  <textarea
                    rows={4}
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    placeholder="Supplier pricing notes, lead times, fabrication reminders..."
                    className="w-full px-3 py-2 border border-[#111111]/15 focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[#111111]/10 bg-[#F8F6F0] flex flex-wrap items-center justify-between gap-3 no-print">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="px-4 py-2 border border-[#111111]/20 text-xs font-medium text-[#111111] bg-white hover:bg-[#F8F6F0]"
              >
                Cancel
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveQuotation()}
                  className="px-4 py-2 border border-[#111111] text-xs font-medium text-[#111111] bg-white hover:bg-[#F8F6F0] disabled:opacity-50"
                >
                  Save Draft / Status
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveQuotation('Sent')}
                  className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#111111] text-white text-xs font-medium hover:bg-[#252525] disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5 text-[#D4AF37]" />
                  {saving ? 'Saving...' : 'Save & Send to Client'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Convert Accepted Quotation to Project Modal */}
      {convertTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleConvertProject}
            className="bg-white border border-[#111111]/15 max-w-lg w-full p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#B08D26] font-semibold">Project Conversion</p>
                <h3 className="font-serif text-xl text-[#111111] mt-0.5">
                  Convert {convertTarget.referenceNumber} to Active Project
                </h3>
              </div>
              <button type="button" onClick={() => setConvertTarget(null)} className="text-[#252525]/60 hover:text-[#111111]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[#252525]/75">
              This creates a tracked project with budget{' '}
              <strong className="tabular-nums">{formatCurrency(convertTarget.totalAmount ?? 0, settings.currency)}</strong>{' '}
              for <strong>{convertTarget.customerName}</strong> and initializes default fabrication milestones.
            </p>
            <div>
              <label className="block font-medium text-[#111111] mb-1">Project Title</label>
              <input
                type="text"
                required
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="w-full px-3 py-2 border border-[#111111]/15"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-[#111111] mb-1">Start Date</label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-2 border border-[#111111]/15"
                />
              </div>
              <div>
                <label className="block font-medium text-[#111111] mb-1">Target Completion</label>
                <input
                  type="date"
                  required
                  value={targetCompletionDate}
                  onChange={(e) => setTargetCompletionDate(e.target.value)}
                  className="w-full px-3 py-2 border border-[#111111]/15"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConvertTarget(null)}
                className="px-4 py-2 border border-[#111111]/15 text-[#111111]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={converting}
                className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#111111] text-white font-medium hover:bg-[#252525] disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                {converting ? 'Creating Project...' : 'Create Project'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
