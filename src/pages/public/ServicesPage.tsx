import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Check, Share2, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useShowroom } from '../../context/ShowroomContext';
import { submitInquiry } from '../../services/firestoreService';
import type { InteriorService } from '../../types';
import { formatCurrency } from '../../utils/format';
import { SafeImage, useUiFeedback } from '../../components/common/UiPrimitives';

const SERVICE_CATEGORIES = [
  'All Services',
  'Interior Design Consultation',
  'Living Room Interior Design',
  'Bedroom Interior Design',
  'Kitchen Interior Design',
  'Office Interior Design',
  'Home Renovation',
  'Custom Furniture Design',
  'Space Planning',
  'Furniture Installation',
  'Other Interior Services',
];

export function ServicesPage() {
  const { services, settings, isUsingPreviewCatalog } = useShowroom();
  const { user, profile } = useAuth();
  const { notify } = useUiFeedback();

  const [selectedCat, setSelectedCat] = useState('All Services');
  const [inquiryService, setInquiryService] = useState<InteriorService | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    customerName: profile?.displayName || '',
    customerEmail: profile?.email || user?.email || '',
    customerPhone: profile?.phone || '',
    message: '',
  });

  const filtered = useMemo(() => {
    if (selectedCat === 'All Services') return services;
    return services.filter((s) => s.category === selectedCat);
  }, [services, selectedCat]);

  const handleServiceInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inquiryService) return;
    setSubmitting(true);
    try {
      const res = await submitInquiry({
        customerId: user?.uid || null,
        customerName: form.customerName,
        customerEmail: form.customerEmail,
        customerPhone: form.customerPhone,
        inquiryType: 'Service',
        relatedItemId: inquiryService.id,
        relatedItemName: inquiryService.name,
        message: form.message,
      });
      notify(`Service inquiry ${res.referenceNumber} submitted.`, 'success');
      setInquiryService(null);
      setForm((prev) => ({ ...prev, message: '' }));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to send inquiry.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleShare = async (service: InteriorService) => {
    const url = `${window.location.origin}/services#${service.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      notify(`Link copied for ${service.name}.`, 'success');
    } catch {
      notify('Copy the page URL to share this service.', 'info');
    }
  };

  return (
    <div className="bg-white min-h-screen">
      <section className="bg-[#F8F6F0] border-b border-[#111111]/10 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <p className="text-xs tracking-[0.2em] uppercase text-[#B08D26] font-medium mb-2">
              Architectural &amp; Studio Offerings {isUsingPreviewCatalog ? '· Demo Preview' : ''}
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl text-[#111111] mb-3">Interior Design Services</h1>
            <p className="text-sm text-[#252525]/75 max-w-2xl leading-relaxed">
              From single-room furnishings and modular kitchen millwork to comprehensive home renovations, our design team guides your project from concept to installation.
            </p>
          </div>
          <Link
            to="/booking"
            className="inline-flex items-center gap-2 px-5 py-3 bg-[#111111] text-white text-xs font-medium hover:bg-[#252525] whitespace-nowrap shrink-0"
          >
            <Calendar className="w-4 h-4 text-[#D4AF37]" /> Book a Consultation
          </Link>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Category Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-6 border-b border-[#111111]/10">
          {SERVICE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCat(cat)}
              className={`px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                selectedCat === cat
                  ? 'bg-[#111111] text-white'
                  : 'bg-[#F8F6F0] text-[#252525] hover:bg-[#111111]/10'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Service Cards */}
        {filtered.length === 0 ? (
          <div className="py-20 text-center bg-[#F8F6F0]/50 border border-[#111111]/10 mt-8 px-6">
            <h2 className="font-serif text-2xl text-[#111111] mb-2">No published services in this category yet</h2>
            <p className="text-sm text-[#252525]/70 mb-6">
              Contact us directly or request a custom quotation for tailored interior design work.
            </p>
            <Link to="/quotation" className="px-5 py-2.5 bg-[#111111] text-white text-xs font-medium">
              Request Custom Quotation
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-[#111111]/10">
            {filtered.map((svc) => (
              <article
                id={svc.slug}
                key={svc.id}
                className="py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
              >
                <div className="lg:col-span-5 aspect-[4/3] bg-[#F8F6F0] border border-[#111111]/10 overflow-hidden">
                  <SafeImage src={svc.coverImage} alt={svc.name} className="w-full h-full object-cover" />
                </div>
                <div className="lg:col-span-7 flex flex-col justify-between space-y-5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#252525]/65 mb-2">
                      <span>{svc.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-[#111111]">{svc.availabilityStatus}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums font-medium text-[#B08D26]">
                        {svc.startingPrice
                          ? `Starting at ${formatCurrency(svc.startingPrice, settings.currency)}`
                          : 'Custom Quotation'}
                      </span>
                    </div>
                    <h2 className="font-serif text-2xl sm:text-3xl text-[#111111] mb-3">{svc.name}</h2>
                    <p className="text-sm text-[#252525]/80 leading-relaxed mb-5">{svc.description}</p>

                    {svc.inclusions && svc.inclusions.length > 0 && (
                      <div className="bg-[#F8F6F0] p-5 border border-[#111111]/8">
                        <p className="text-xs font-semibold text-[#111111] mb-3">Service Inclusions</p>
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-[#252525]/85">
                          {svc.inclusions.map((inc, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <Check className="w-3.5 h-3.5 text-[#B08D26] shrink-0 mt-0.5" />
                              <span>{inc}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <Link
                      to={`/booking?service=${encodeURIComponent(svc.id)}`}
                      className="px-5 py-2.5 bg-[#111111] text-white text-xs font-medium hover:bg-[#252525] transition-colors whitespace-nowrap"
                    >
                      Book Consultation
                    </Link>
                    <Link
                      to={`/quotation?serviceId=${encodeURIComponent(svc.id)}&serviceName=${encodeURIComponent(svc.name)}`}
                      className="px-5 py-2.5 bg-[#D4AF37] text-[#111111] text-xs font-semibold hover:bg-[#E6C875] transition-colors whitespace-nowrap"
                    >
                      Request Quotation
                    </Link>
                    <button
                      type="button"
                      onClick={() => setInquiryService(svc)}
                      className="px-4 py-2.5 border border-[#111111]/20 text-xs font-medium text-[#111111] hover:bg-[#F8F6F0] whitespace-nowrap"
                    >
                      Send Inquiry
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleShare(svc)}
                      className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs text-[#252525]/70 hover:text-[#111111]"
                    >
                      <Share2 className="w-3.5 h-3.5" /> Share
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Service Inquiry Modal */}
      {inquiryService && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white border border-[#111111]/15 max-w-lg w-full p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <p className="text-xs text-[#B08D26] font-medium">Service Inquiry</p>
                <h3 className="font-serif text-xl text-[#111111]">{inquiryService.name}</h3>
              </div>
              <button type="button" onClick={() => setInquiryService(null)} className="p-1 text-[#252525]/60 hover:text-[#111111]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleServiceInquiry} className="space-y-3.5">
              <input
                type="text"
                required
                placeholder="Your Full Name *"
                value={form.customerName}
                onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="tel"
                  required
                  placeholder="Contact Number *"
                  value={form.customerPhone}
                  onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20"
                />
                <input
                  type="email"
                  required
                  placeholder="Email Address *"
                  value={form.customerEmail}
                  onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20"
                />
              </div>
              <textarea
                required
                rows={4}
                placeholder="Tell us about your room, timeline, or goals..."
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20"
              />
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setInquiryService(null)}
                  className="px-4 py-2 text-xs font-medium border border-[#111111]/20"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-[#111111] text-white text-xs font-medium hover:bg-[#252525] disabled:opacity-50"
                >
                  {submitting ? 'Sending...' : 'Submit Inquiry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
