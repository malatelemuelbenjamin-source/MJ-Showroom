import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Mail, MapPin, MessageCircle, Phone, Send } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useShowroom } from '../../context/ShowroomContext';
import { SHOWROOM_IMAGES } from '../../data/demoSeedData';
import { submitInquiry } from '../../services/firestoreService';
import { sanitizeExternalUrl } from '../../utils/format';
import { SafeImage, useUiFeedback } from '../../components/common/UiPrimitives';

export function AboutPage() {
  const { settings, services } = useShowroom();

  return (
    <div className="bg-white min-h-screen">
      <section className="bg-[#F8F6F0] border-b border-[#111111]/10 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs tracking-[0.2em] uppercase text-[#B08D26] font-medium">About Us</p>
            <h1 className="font-serif text-4xl sm:text-5xl text-[#111111] leading-tight">
              {settings.businessName}
            </h1>
            <p className="font-serif italic text-lg text-[#B08D26]">{settings.tagline}</p>
            <p className="text-sm sm:text-base text-[#252525]/80 leading-relaxed whitespace-pre-line">
              {settings.aboutIntro}
            </p>
          </div>
          <div className="lg:col-span-6 aspect-[4/3] bg-white border border-[#111111]/10 overflow-hidden">
            <SafeImage
              src={SHOWROOM_IMAGES.heroLiving}
              alt={settings.businessName}
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Mission & Vision */}
      <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 pb-14 border-b border-[#111111]/10">
          <div className="space-y-3">
            <p className="text-xs tracking-[0.2em] uppercase text-[#B08D26] font-medium">Our Mission</p>
            <h2 className="font-serif text-2xl text-[#111111]">Enduring Spaces, Thoughtful Craft</h2>
            <p className="text-sm text-[#252525]/80 leading-relaxed">{settings.aboutMission}</p>
          </div>
          <div className="space-y-3">
            <p className="text-xs tracking-[0.2em] uppercase text-[#B08D26] font-medium">Our Vision</p>
            <h2 className="font-serif text-2xl text-[#111111]">Trusted Home &amp; Interior Partner</h2>
            <p className="text-sm text-[#252525]/80 leading-relaxed">{settings.aboutVision}</p>
          </div>
        </div>

        {/* Core Values */}
        {settings.aboutValues && settings.aboutValues.length > 0 && (
          <div className="py-14 border-b border-[#111111]/10">
            <h2 className="font-serif text-2xl text-[#111111] mb-8">Our Core Values</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {settings.aboutValues.map((val, idx) => (
                <div key={idx} className="bg-[#F8F6F0] border border-[#111111]/8 p-6">
                  <p className="text-xs font-mono text-[#B08D26] mb-2">0{idx + 1}</p>
                  <p className="font-serif text-lg text-[#111111]">{val}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Services Overview + Showroom Gallery */}
        <div className="py-14 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-4">
            <h2 className="font-serif text-2xl text-[#111111]">What We Offer</h2>
            <ul className="space-y-2.5 text-sm text-[#252525]/80">
              {services.slice(0, 6).map((s) => (
                <li key={s.id} className="pb-2.5 border-b border-[#111111]/8 flex items-center justify-between gap-2">
                  <span>{s.name}</span>
                  <Link to="/services" className="text-xs text-[#B08D26] hover:underline shrink-0">
                    Explore
                  </Link>
                </li>
              ))}
            </ul>
            <div className="pt-4 flex flex-wrap gap-3">
              <Link to="/contact" className="px-5 py-2.5 bg-[#111111] text-white text-xs font-medium">
                Contact Our Team
              </Link>
              <Link to="/quotation" className="px-5 py-2.5 border border-[#111111]/25 text-xs font-medium text-[#111111]">
                Request Quotation
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-2 gap-4">
            <SafeImage src={SHOWROOM_IMAGES.sofa} alt="Showroom sofa detail" className="w-full h-full object-cover border border-[#111111]/10" />
            <SafeImage src={SHOWROOM_IMAGES.kitchen} alt="Custom kitchen cabinetry" className="w-full h-full object-cover border border-[#111111]/10" />
            <SafeImage src={SHOWROOM_IMAGES.bedroom} alt="Master bedroom suite" className="w-full h-full object-cover border border-[#111111]/10" />
            <SafeImage src={SHOWROOM_IMAGES.dining} alt="Solid walnut dining room" className="w-full h-full object-cover border border-[#111111]/10" />
          </div>
        </div>
      </section>
    </div>
  );
}

export function ContactPage() {
  const { settings } = useShowroom();
  const { user, profile } = useAuth();
  const { notify } = useUiFeedback();

  const [form, setForm] = useState({
    customerName: profile?.displayName || '',
    customerEmail: profile?.email || user?.email || '',
    customerPhone: profile?.phone || '',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [refNumber, setRefNumber] = useState<string | null>(null);

  const fbUrl = sanitizeExternalUrl(settings.facebookUrl);
  const messengerUrl = sanitizeExternalUrl(settings.messengerUrl);
  const igUrl = sanitizeExternalUrl(settings.instagramUrl);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.customerName.trim().length < 2 || form.customerPhone.trim().length < 5 || form.message.trim().length < 5) {
      notify('Please complete all required fields with valid contact details.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await submitInquiry({
        customerId: user?.uid || null,
        customerName: form.customerName,
        customerEmail: form.customerEmail,
        customerPhone: form.customerPhone,
        inquiryType: 'General',
        message: form.message,
      });
      setRefNumber(res.referenceNumber);
      setForm((prev) => ({ ...prev, message: '' }));
      notify(`Message received (${res.referenceNumber}).`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to send inquiry.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white min-h-screen">
      <section className="bg-[#F8F6F0] border-b border-[#111111]/10 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs tracking-[0.2em] uppercase text-[#B08D26] font-medium mb-2">Get In Touch</p>
          <h1 className="font-serif text-4xl sm:text-5xl text-[#111111] mb-3">Contact MJ Golden Home&apos;s</h1>
          <p className="text-sm text-[#252525]/75 max-w-2xl">
            Reach our furniture and interior specialists by phone, Messenger, or our verified inquiry form below.
          </p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 lg:grid-cols-12 gap-12">
        {/* Business Details */}
        <div className="lg:col-span-5 space-y-6">
          <div className="border border-[#111111]/10 p-6 space-y-5 bg-[#F8F6F0]/60">
            <h2 className="font-serif text-2xl text-[#111111]">Showroom Information</h2>
            <div className="space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-[#B08D26] mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-[#252525]/60">Direct Phone</p>
                  <a
                    href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                    className="font-semibold text-[#111111] tabular-nums hover:text-[#B08D26]"
                  >
                    {settings.phone}
                  </a>
                </div>
              </div>

              {settings.email && (
                <div className="flex items-start gap-3">
                  <Mail className="w-4 h-4 text-[#B08D26] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-[#252525]/60">Email</p>
                    <a href={`mailto:${settings.email}`} className="font-medium text-[#111111] hover:text-[#B08D26]">
                      {settings.email}
                    </a>
                  </div>
                </div>
              )}

              <div className="flex items-start gap-3">
                <Clock className="w-4 h-4 text-[#B08D26] mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-[#252525]/60">Operating Hours</p>
                  <p className="text-[#111111]">{settings.operatingHours || 'Monday – Saturday, 9:00 AM – 6:00 PM'}</p>
                </div>
              </div>

              {settings.address && (
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#B08D26] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-[#252525]/60">Showroom Address</p>
                    <p className="text-[#111111]">{settings.address}</p>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[#111111]/10 flex flex-wrap gap-3">
              <a
                href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                className="px-4 py-2.5 bg-[#111111] text-white text-xs font-medium hover:bg-[#252525]"
              >
                Call Now
              </a>
              {messengerUrl && (
                <a
                  href={messengerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-[#111111]/25 text-[#111111] text-xs font-medium hover:bg-white"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-[#B08D26]" /> Message on Messenger
                </a>
              )}
            </div>

            {(fbUrl || igUrl) && (
              <div className="pt-2 flex items-center gap-4 text-xs text-[#B08D26]">
                {fbUrl && (
                  <a href={fbUrl} target="_blank" rel="noopener noreferrer" className="underline">
                    Facebook Page
                  </a>
                )}
                {igUrl && (
                  <a href={igUrl} target="_blank" rel="noopener noreferrer" className="underline">
                    Instagram
                  </a>
                )}
              </div>
            )}
          </div>

          {settings.address && (
            <div className="border border-[#111111]/10 p-5 bg-white">
              <p className="text-xs font-semibold text-[#111111] mb-1">Showroom Location</p>
              <p className="text-xs text-[#252525]/75 mb-3">{settings.address}</p>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.address)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-medium text-[#B08D26] underline"
              >
                Open Directions in Google Maps →
              </a>
            </div>
          )}
        </div>

        {/* Contact Inquiry Form */}
        <div className="lg:col-span-7 border border-[#111111]/10 p-6 sm:p-8 bg-white">
          {refNumber ? (
            <div className="py-10 space-y-4">
              <p className="text-xs uppercase tracking-widest text-[#B08D26] font-semibold">Inquiry Sent</p>
              <h2 className="font-serif text-3xl text-[#111111]">We have received your message</h2>
              <p className="text-sm text-[#252525]/75">
                Reference Number: <span className="font-mono font-semibold text-[#111111]">{refNumber}</span>
              </p>
              <p className="text-xs text-[#252525]/65">
                Our team will review your inquiry and follow up using your contact details.
              </p>
              <button
                type="button"
                onClick={() => setRefNumber(null)}
                className="px-5 py-2.5 bg-[#111111] text-white text-xs font-medium"
              >
                Submit Another Inquiry
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <h2 className="font-serif text-2xl text-[#111111] mb-1">Send Us an Inquiry</h2>
                <p className="text-xs text-[#252525]/65">
                  Need detailed pricing or room design advice? You can also use our{' '}
                  <Link to="/quotation" className="underline text-[#111111]">
                    Quotation Request Form
                  </Link>
                  .
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#252525] mb-1.5">Full Name *</label>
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
                  <label className="block text-xs font-medium text-[#252525] mb-1.5">Phone Number *</label>
                  <input
                    type="tel"
                    required
                    maxLength={40}
                    value={form.customerPhone}
                    onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20 focus:border-[#111111] focus:outline-none"
                  />
                </div>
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
                <label className="block text-xs font-medium text-[#252525] mb-1.5">Message *</label>
                <textarea
                  required
                  rows={5}
                  maxLength={3000}
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20 focus:border-[#111111] focus:outline-none"
                  placeholder="Share your furniture requirements, dimensions, or interior design questions..."
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#111111] text-white text-sm font-medium hover:bg-[#252525] disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                {submitting ? 'Sending...' : 'Submit Inquiry'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
