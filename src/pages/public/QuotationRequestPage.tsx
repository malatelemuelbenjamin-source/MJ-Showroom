import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, FileText, Trash2, Upload } from 'lucide-react';
import { z } from 'zod';
import { useAuth } from '../../context/AuthContext';
import { useShowroom } from '../../context/ShowroomContext';
import { submitQuotationRequest } from '../../services/firestoreService';
import { uploadImageToStorage } from '../../services/storageService';
import type { ContactMethod } from '../../types';
import { useUiFeedback } from '../../components/common/UiPrimitives';

const quotationFormSchema = z.object({
  customerName: z.string().trim().min(2, 'Please enter your full name.'),
  customerPhone: z.string().trim().min(7, 'Please enter a valid contact number.'),
  customerEmail: z.string().trim().email('Please enter a valid email address.'),
  preferredContact: z.enum(['Phone', 'Email', 'Messenger', 'SMS']),
  itemType: z.enum(['Product', 'Service', 'Custom']),
  quantity: z.coerce.number().int().min(1).max(1000),
  projectDescription: z.string().trim().min(10, 'Please describe your furniture or interior requirements (at least 10 characters).'),
});

export function QuotationRequestPage() {
  const { products, services, settings } = useShowroom();
  const { user, profile } = useAuth();
  const { notify } = useUiFeedback();
  const [searchParams] = useSearchParams();

  const initialProductId = searchParams.get('productId') || '';
  const initialProductName = searchParams.get('productName') || '';
  const initialServiceId = searchParams.get('serviceId') || '';
  const initialServiceName = searchParams.get('serviceName') || '';

  const defaultItemType: 'Product' | 'Service' | 'Custom' = initialProductId
    ? 'Product'
    : initialServiceId
    ? 'Service'
    : 'Product';

  const [form, setForm] = useState({
    customerName: profile?.displayName || '',
    customerPhone: profile?.phone || '',
    customerEmail: profile?.email || user?.email || '',
    preferredContact: 'Phone' as ContactMethod,
    itemType: defaultItemType as 'Product' | 'Service' | 'Custom',
    productId: initialProductId,
    productName: initialProductName,
    serviceId: initialServiceId,
    serviceName: initialServiceName,
    quantity: 1,
    preferredMaterial: '',
    preferredDimensions: '',
    designPreferences: '',
    budgetRange: '',
    projectDescription: '',
  });

  const [referenceUrls, setReferenceUrls] = useState<string[]>([]);
  const [uploadingPct, setUploadingPct] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  if (settings.requireLoginForRequests && !user) {
    return (
      <div className="max-w-xl mx-auto px-6 py-20 text-center">
        <h1 className="font-serif text-3xl text-[#111111] mb-3">Sign In Required</h1>
        <p className="text-sm text-[#252525]/75 mb-6">
          MJ Golden Home&apos;s currently requires a customer account before submitting a quotation request so you can track, download PDFs, and approve quotes online.
        </p>
        <Link to="/account" className="px-6 py-3 bg-[#111111] text-white text-sm font-medium">
          Sign In or Register
        </Link>
      </div>
    );
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (referenceUrls.length >= 5) {
      notify('Maximum of 5 reference images allowed.', 'error');
      return;
    }
    if (!user) {
      notify('Please sign in to upload private reference images securely, or describe your references in the notes.', 'info');
      return;
    }
    setUploadingPct(5);
    try {
      const result = await uploadImageToStorage({
        file,
        folder: 'customer-references',
        userId: user.uid,
        onProgress: (pct) => setUploadingPct(pct),
      });
      setReferenceUrls((prev) => [...prev, result.url]);
      notify('Reference photo uploaded securely.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploadingPct(null);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = quotationFormSchema.safeParse(form);
    if (!validation.success) {
      notify(validation.error.issues[0]?.message || 'Please check your form details.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const selectedProd = products.find((p) => p.id === form.productId);
      const selectedSvc = services.find((s) => s.id === form.serviceId);

      const res = await submitQuotationRequest({
        customerId: user?.uid || null,
        customerName: form.customerName,
        customerEmail: form.customerEmail,
        customerPhone: form.customerPhone,
        preferredContact: form.preferredContact,
        itemType: form.itemType,
        productId: form.itemType === 'Product' ? selectedProd?.id || form.productId || null : null,
        productName: form.itemType === 'Product' ? selectedProd?.name || form.productName || null : null,
        serviceId: form.itemType === 'Service' ? selectedSvc?.id || form.serviceId || null : null,
        serviceName: form.itemType === 'Service' ? selectedSvc?.name || form.serviceName || null : null,
        quantity: Number(form.quantity),
        preferredMaterial: form.preferredMaterial,
        preferredDimensions: form.preferredDimensions,
        designPreferences: form.designPreferences,
        budgetRange: form.budgetRange,
        projectDescription: form.projectDescription,
        referenceImageUrls: referenceUrls,
      });

      setSubmittedRef(res.referenceNumber);
      notify(`Quotation request ${res.referenceNumber} saved.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to submit quotation request.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white min-h-screen">
      <section className="bg-[#F8F6F0] border-b border-[#111111]/10 py-14">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <p className="text-xs tracking-[0.2em] uppercase text-[#B08D26] font-medium mb-2">Formal Pricing Desk</p>
          <h1 className="font-serif text-4xl sm:text-5xl text-[#111111] mb-3">Request a Quotation</h1>
          <p className="text-sm text-[#252525]/75 leading-relaxed">
            Provide your preferred item, material specifications, dimensions, and project scope. Our estimators will prepare an itemized quotation with transparent costs and validity terms.
          </p>
        </div>
      </section>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        {submittedRef ? (
          <div className="border border-[#D4AF37]/50 bg-[#F8F6F0] p-8 sm:p-10 space-y-5">
            <div className="flex items-center gap-3 text-[#111111]">
              <CheckCircle2 className="w-7 h-7 text-[#B08D26]" />
              <div>
                <p className="text-xs uppercase tracking-widest text-[#B08D26] font-semibold">Quotation Request Recorded</p>
                <h2 className="font-serif text-2xl sm:text-3xl">Reference #{submittedRef}</h2>
              </div>
            </div>
            <p className="text-sm text-[#252525]/80 leading-relaxed">
              Your quotation request has been saved to our database and sent to the MJ Golden Home&apos;s estimation desk.
              {user
                ? ' You can track status updates, download the formal PDF, and accept or decline the finalized quotation inside your Customer Account Portal.'
                : ' Sign in or create a customer account to track quotations online, or wait for our team to contact you directly.'}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              {user && (
                <Link to="/account" className="px-5 py-2.5 bg-[#111111] text-white text-xs font-medium">
                  Track in My Account
                </Link>
              )}
              <button
                type="button"
                onClick={() => {
                  setSubmittedRef(null);
                  setForm((prev) => ({ ...prev, projectDescription: '' }));
                }}
                className="px-5 py-2.5 border border-[#111111]/25 text-xs font-medium text-[#111111] hover:bg-white"
              >
                Submit Another Request
              </button>
              <Link to="/catalog" className="px-5 py-2.5 text-xs font-medium text-[#252525] underline">
                Return to Catalog
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-8 border border-[#111111]/10 p-6 sm:p-10">
            {/* Step 1: Contact Details */}
            <div className="space-y-4">
              <h2 className="font-serif text-xl text-[#111111] pb-2 border-b border-[#111111]/10">
                1. Your Contact Information
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#252525] mb-1.5">Customer Name *</label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={form.customerName}
                    onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20 focus:border-[#111111] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#252525] mb-1.5">Contact Number *</label>
                  <input
                    type="tel"
                    required
                    maxLength={40}
                    value={form.customerPhone}
                    onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20 focus:border-[#111111] focus:outline-none"
                    placeholder="09XX XXX XXXX"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#252525] mb-1.5">Email Address *</label>
                  <input
                    type="email"
                    required
                    maxLength={254}
                    value={form.customerEmail}
                    onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20 focus:border-[#111111] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#252525] mb-1.5">Preferred Contact Method *</label>
                  <select
                    value={form.preferredContact}
                    onChange={(e) => setForm({ ...form, preferredContact: e.target.value as ContactMethod })}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20 bg-white focus:border-[#111111] focus:outline-none"
                  >
                    <option value="Phone">Phone Call</option>
                    <option value="Messenger">Facebook Messenger</option>
                    <option value="SMS">SMS / Text</option>
                    <option value="Email">Email</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Step 2: Product or Service Details */}
            <div className="space-y-4">
              <h2 className="font-serif text-xl text-[#111111] pb-2 border-b border-[#111111]/10">
                2. Item &amp; Design Specifications
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(['Product', 'Service', 'Custom'] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setForm({ ...form, itemType: type })}
                    className={`py-2.5 px-4 text-xs font-medium border transition-colors ${
                      form.itemType === type
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-[#F8F6F0] text-[#252525] border-[#111111]/15 hover:border-[#111111]'
                    }`}
                  >
                    {type === 'Product' ? 'Catalog Furniture' : type === 'Service' ? 'Interior Service' : 'Custom Fabrication'}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {form.itemType === 'Product' && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#252525] mb-1.5">Select Furniture Product</label>
                    <select
                      value={form.productId}
                      onChange={(e) => {
                        const p = products.find((item) => item.id === e.target.value);
                        setForm({ ...form, productId: e.target.value, productName: p?.name || '' });
                      }}
                      className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20 bg-white"
                    >
                      <option value="">-- Choose a catalog product or specify below --</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.sku})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {form.itemType === 'Service' && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#252525] mb-1.5">Select Interior Service</label>
                    <select
                      value={form.serviceId}
                      onChange={(e) => {
                        const s = services.find((item) => item.id === e.target.value);
                        setForm({ ...form, serviceId: e.target.value, serviceName: s?.name || '' });
                      }}
                      className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20 bg-white"
                    >
                      <option value="">-- Choose an interior service --</option>
                      {services.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {form.itemType === 'Custom' && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#252525] mb-1.5">Custom Piece / Project Name</label>
                    <input
                      type="text"
                      maxLength={160}
                      value={form.productName}
                      onChange={(e) => setForm({ ...form, productName: e.target.value })}
                      placeholder="e.g., Built-in L-Shape Kitchen Cabinet & Island"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-[#252525] mb-1.5">Quantity *</label>
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    required
                    value={form.quantity}
                    onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20 tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#252525] mb-1.5">Preferred Material / Finish</label>
                  <input
                    type="text"
                    maxLength={200}
                    value={form.preferredMaterial}
                    onChange={(e) => setForm({ ...form, preferredMaterial: e.target.value })}
                    placeholder="e.g., Solid Walnut, Matte Black Laminate, Cream Bouclé"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#252525] mb-1.5">Preferred Dimensions</label>
                  <input
                    type="text"
                    maxLength={200}
                    value={form.preferredDimensions}
                    onChange={(e) => setForm({ ...form, preferredDimensions: e.target.value })}
                    placeholder="e.g., 240cm W × 95cm D or 24 sqm living area"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#252525] mb-1.5">Design Preferences</label>
                  <input
                    type="text"
                    maxLength={1000}
                    value={form.designPreferences}
                    onChange={(e) => setForm({ ...form, designPreferences: e.target.value })}
                    placeholder="e.g., Warm minimalist, brass hardware, concealed lighting"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#252525] mb-1.5">Estimated Budget Range (PHP)</label>
                  <select
                    value={form.budgetRange}
                    onChange={(e) => setForm({ ...form, budgetRange: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20 bg-white"
                  >
                    <option value="">Prefer to discuss</option>
                    <option value="Under ₱30,000">Under ₱30,000</option>
                    <option value="₱30,000 – ₱75,000">₱30,000 – ₱75,000</option>
                    <option value="₱75,000 – ₱150,000">₱75,000 – ₱150,000</option>
                    <option value="₱150,000 – ₱350,000">₱150,000 – ₱350,000</option>
                    <option value="₱350,000+">₱350,000+</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#252525] mb-1.5">Project Description &amp; Notes *</label>
                <textarea
                  required
                  rows={4}
                  maxLength={3000}
                  value={form.projectDescription}
                  onChange={(e) => setForm({ ...form, projectDescription: e.target.value })}
                  placeholder="Describe room layout, installation location, target delivery timeline, and any custom requests..."
                  className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20"
                />
              </div>

              {/* Reference Images Upload */}
              <div className="bg-[#F8F6F0] border border-[#111111]/10 p-4 space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-[#111111]">Reference Photos (Optional, Private)</p>
                    <p className="text-[11px] text-[#252525]/65">
                      JPEG, PNG, or WebP up to 5 MB. Private customer attachments require sign-in so only you and authorized staff can view them.
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-[#111111]/20 text-xs font-medium cursor-pointer hover:bg-[#111111] hover:text-white transition-colors shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    {uploadingPct !== null ? `${uploadingPct}%` : 'Upload Photo'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={handleFileUpload}
                      className="hidden"
                      disabled={uploadingPct !== null}
                    />
                  </label>
                </div>
                {referenceUrls.length > 0 && (
                  <div className="flex flex-wrap gap-3 pt-1">
                    {referenceUrls.map((url, idx) => (
                      <div key={idx} className="relative w-20 h-20 border border-[#111111]/15 overflow-hidden">
                        <img src={url} alt={`Reference ${idx + 1}`} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setReferenceUrls((prev) => prev.filter((_, i) => i !== idx))}
                          className="absolute top-1 right-1 bg-black/75 text-white p-1"
                          aria-label="Remove image"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[#111111]/10">
              <p className="text-xs text-[#252525]/65">
                Submitting a quotation request carries zero obligation and is not an online payment.
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 bg-[#111111] text-white text-sm font-medium hover:bg-[#252525] disabled:opacity-50 whitespace-nowrap"
              >
                <FileText className="w-4 h-4 text-[#D4AF37]" />
                {submitting ? 'Submitting Request...' : 'Submit Quotation Request'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
