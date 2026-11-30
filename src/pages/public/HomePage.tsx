import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Phone, Send } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useShowroom } from '../../context/ShowroomContext';
import { SHOWROOM_IMAGES } from '../../data/demoSeedData';
import { submitInquiry } from '../../services/firestoreService';
import { formatCurrency } from '../../utils/format';
import { SafeImage, useUiFeedback } from '../../components/common/UiPrimitives';

export function HomePage() {
  const { settings, products, categories, services, portfolio, testimonials, loading, isUsingPreviewCatalog } =
    useShowroom();
  const { user, profile } = useAuth();
  const { notify } = useUiFeedback();

  const [quickForm, setQuickForm] = useState({
    customerName: profile?.displayName || '',
    customerEmail: profile?.email || user?.email || '',
    customerPhone: profile?.phone || '',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const featuredProducts = products.filter((p) => p.featured).slice(0, 6);
  const displayProducts = featuredProducts.length > 0 ? featuredProducts : products.slice(0, 6);
  const featuredPortfolio = portfolio.filter((p) => p.featured).slice(0, 3);
  const popularCategories = categories.filter((c) => c.isActive).slice(0, 6);

  const handleQuickInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickForm.customerName.trim() || !quickForm.customerEmail.trim() || !quickForm.customerPhone.trim() || !quickForm.message.trim()) {
      notify('Please complete your name, email, phone number, and message.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await submitInquiry({
        customerId: user?.uid || null,
        customerName: quickForm.customerName,
        customerEmail: quickForm.customerEmail,
        customerPhone: quickForm.customerPhone,
        inquiryType: 'General',
        message: quickForm.message,
      });
      setSubmittedRef(res.referenceNumber);
      setQuickForm((prev) => ({ ...prev, message: '' }));
      notify(`Inquiry ${res.referenceNumber} submitted successfully.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to send inquiry right now.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      {/* 1. Editorial Luxury Hero Section */}
      <section className="relative bg-[#111111] text-white overflow-hidden">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch min-h-[580px]">
          <div className="lg:col-span-6 px-6 sm:px-10 lg:px-12 py-16 lg:py-24 flex flex-col justify-center space-y-6">
            <p className="text-xs tracking-[0.22em] uppercase text-[#E6C875] font-medium">
              {settings.businessName}
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.35rem] leading-[1.1] tracking-tight text-white">
              Create Your Dream Home With MJ Golden Home&apos;s.
            </h1>
            <p className="text-sm sm:text-base text-white/75 leading-relaxed max-w-xl">
              {settings.tagline} Discover tailored furniture pieces, bespoke cabinetry, and architectural interior design services crafted with enduring materials and transparent quotation workflows.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3.5">
              <Link
                to="/catalog"
                className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#D4AF37] text-[#111111] text-sm font-semibold hover:bg-[#E6C875] transition-colors whitespace-nowrap"
              >
                Shop Furniture
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/services"
                className="inline-flex items-center gap-2 px-5 py-3.5 border border-white/25 text-white text-sm font-medium hover:border-[#E6C875] hover:text-[#E6C875] transition-colors whitespace-nowrap"
              >
                Explore Interior Services
              </Link>
              <Link
                to="/quotation"
                className="inline-flex items-center gap-2 px-4 py-3.5 text-sm font-medium text-[#E6C875] hover:text-white underline underline-offset-4 transition-colors whitespace-nowrap"
              >
                Request a Quotation
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[340px] lg:min-h-full">
            <SafeImage
              src={SHOWROOM_IMAGES.heroLiving}
              alt="MJ Golden Home's Luxury Living Room Digital Showroom"
              className="w-full h-full object-cover"
              aspectClass="h-full min-h-[340px]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#111111]/65 via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#111111]/45 lg:via-transparent lg:to-transparent pointer-events-none" />
          </div>
        </div>

        {/* Full-Width Trust & Action Strip Below Split Hero */}
        <div className="border-t border-white/10 bg-[#171717]">
          <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-12 py-5 grid grid-cols-2 lg:grid-cols-4 gap-6 text-xs">
            <div>
              <p className="text-[#E6C875] font-medium mb-0.5">Direct Showroom Line</p>
              <p className="text-white/85 tabular-nums">{settings.phone}</p>
            </div>
            <div>
              <p className="text-[#E6C875] font-medium mb-0.5">Made-to-Measure Craft</p>
              <p className="text-white/80">Custom sizing, upholstery &amp; wood finishes</p>
            </div>
            <div>
              <p className="text-[#E6C875] font-medium mb-0.5">Itemized Quotations</p>
              <p className="text-white/80">Formal PDF quotes with clear cost breakdown</p>
            </div>
            <div>
              <p className="text-[#E6C875] font-medium mb-0.5">Design Consultations</p>
              <Link to="/booking" className="text-white hover:text-[#E6C875] inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#D4AF37]" /> Schedule appointment
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Featured Furniture Collection */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-10 border-b border-[#111111]/10">
            <div>
              <p className="text-xs tracking-[0.2em] uppercase text-[#B08D26] font-medium mb-2">
                Curated Furnishings {isUsingPreviewCatalog ? '· Demo Preview' : ''}
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl text-[#111111]">Featured Furniture Collection</h2>
            </div>
            <Link
              to="/catalog"
              className="text-sm font-medium text-[#111111] hover:text-[#B08D26] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              View full catalog <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 pt-10">
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse space-y-3">
                  <div className="aspect-[4/3] bg-[#F8F6F0]" />
                  <div className="h-4 bg-[#F8F6F0] w-2/3" />
                  <div className="h-3 bg-[#F8F6F0] w-1/3" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 pt-10">
              {displayProducts.map((product) => (
                <Link
                  key={product.id}
                  to={`/catalog/${product.slug}`}
                  className="group block transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <div className="aspect-[4/3] bg-[#F8F6F0] overflow-hidden border border-[#111111]/8 mb-4">
                    <SafeImage
                      src={product.images?.[0]}
                      alt={product.name}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="flex items-center gap-2 text-xs text-[#252525]/60 mb-1">
                    <span>{product.categoryName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{product.availabilityStatus}</span>
                  </div>
                  <h3 className="font-serif text-lg text-[#111111] group-hover:text-[#B08D26] transition-colors mb-1.5">
                    {product.name}
                  </h3>
                  <div className="flex items-baseline gap-2.5 text-sm font-medium tabular-nums">
                    {product.hidePrice ? (
                      <span className="text-[#B08D26]">Request a Quote</span>
                    ) : product.discountedPrice ? (
                      <>
                        <span className="text-[#111111]">{formatCurrency(product.discountedPrice, settings.currency)}</span>
                        <span className="text-xs text-[#252525]/45 line-through">
                          {formatCurrency(product.price, settings.currency)}
                        </span>
                      </>
                    ) : (
                      <span className="text-[#111111]">{formatCurrency(product.price, settings.currency)}</span>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 3. Popular Categories & Interior Services */}
      <section className="py-20 bg-[#F8F6F0] border-y border-[#111111]/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          {/* Categories */}
          <div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-xs tracking-[0.2em] uppercase text-[#B08D26] font-medium mb-2">Browse By Space</p>
                <h2 className="font-serif text-3xl text-[#111111]">Popular Furniture Categories</h2>
              </div>
              <Link to="/catalog" className="text-sm font-medium text-[#111111] hover:text-[#B08D26] inline-flex items-center gap-1.5">
                All {categories.length} categories <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {popularCategories.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/catalog?category=${encodeURIComponent(cat.id)}`}
                  className="group bg-white border border-[#111111]/10 p-5 flex items-center gap-4 hover:border-[#D4AF37] transition-colors"
                >
                  <div className="w-20 h-20 shrink-0 overflow-hidden bg-[#F8F6F0]">
                    <SafeImage src={cat.imageUrl} alt={cat.name} className="w-full h-full object-cover" aspectClass="w-20 h-20" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-serif text-base text-[#111111] group-hover:text-[#B08D26] transition-colors truncate">
                      {cat.name}
                    </h3>
                    <p className="text-xs text-[#252525]/65 line-clamp-2 mt-1">{cat.description}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Interior Design Services Spotlight */}
          <div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-xs tracking-[0.2em] uppercase text-[#B08D26] font-medium mb-2">Studio Services</p>
                <h2 className="font-serif text-3xl text-[#111111]">Interior Design &amp; Custom Millwork</h2>
              </div>
              <Link to="/services" className="text-sm font-medium text-[#111111] hover:text-[#B08D26] inline-flex items-center gap-1.5">
                Explore all services <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {services.slice(0, 3).map((svc) => (
                <div key={svc.id} className="bg-white border border-[#111111]/10 flex flex-col">
                  <div className="aspect-[4/3] overflow-hidden bg-[#F8F6F0]">
                    <SafeImage src={svc.coverImage} alt={svc.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="p-6 flex-1 flex flex-col">
                    <p className="text-xs text-[#252525]/60 mb-1">
                      {svc.category} · {svc.availabilityStatus}
                    </p>
                    <h3 className="font-serif text-xl text-[#111111] mb-2">{svc.name}</h3>
                    <p className="text-sm text-[#252525]/75 leading-relaxed line-clamp-3 mb-5 flex-1">
                      {svc.description}
                    </p>
                    <div className="pt-4 border-t border-[#111111]/10 flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-[#111111] tabular-nums">
                        {svc.startingPrice
                          ? `From ${formatCurrency(svc.startingPrice, settings.currency)}`
                          : 'Custom Quote'}
                      </span>
                      <Link
                        to={`/booking?service=${encodeURIComponent(svc.id)}`}
                        className="text-xs font-semibold text-[#111111] hover:text-[#B08D26] whitespace-nowrap"
                      >
                        Book Consult →
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Featured Interior Projects Portfolio */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-10 border-b border-[#111111]/10">
            <div>
              <p className="text-xs tracking-[0.2em] uppercase text-[#B08D26] font-medium mb-2">
                Selected Works {isUsingPreviewCatalog ? '· Demonstration Showcase' : ''}
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl text-[#111111]">Featured Interior Projects</h2>
            </div>
            <Link to="/portfolio" className="text-sm font-medium text-[#111111] hover:text-[#B08D26] inline-flex items-center gap-1.5">
              View design portfolio <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-10">
            {featuredPortfolio.map((item) => (
              <Link key={item.id} to={`/portfolio/${item.id}`} className="group block">
                <div className="aspect-[4/3] overflow-hidden bg-[#F8F6F0] border border-[#111111]/10 mb-4">
                  <SafeImage
                    src={item.afterImage || item.galleryImages?.[0]}
                    alt={item.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <p className="text-xs text-[#252525]/60 mb-1">
                  {item.category} · {item.status}
                  {item.completionDate ? ` · ${item.completionDate}` : ''}
                </p>
                <h3 className="font-serif text-xl text-[#111111] group-hover:text-[#B08D26] transition-colors mb-1.5">
                  {item.title}
                </h3>
                <p className="text-sm text-[#252525]/70 line-clamp-2 leading-relaxed">{item.description}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Why Choose Us + Client Testimonials */}
      <section className="py-20 bg-[#111111] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5">
              <p className="text-xs tracking-[0.2em] uppercase text-[#E6C875] font-medium mb-3">
                Why Choose MJ Golden Home&apos;s
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl text-white leading-tight mb-4">
                Architectural Discipline Meets Everyday Warmth
              </h2>
              <p className="text-sm text-white/70 leading-relaxed">
                From initial spatial consultation and itemized quotations to workshop fabrication and installation, every step is tracked transparently inside one dedicated showroom platform.
              </p>
            </div>
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-8">
              {[
                {
                  num: '01.',
                  title: 'Tailored Craftsmanship',
                  desc: 'Ready-to-ship furnishings and made-to-order pieces engineered for your room proportions and material preferences.',
                },
                {
                  num: '02.',
                  title: 'Transparent Quotations',
                  desc: 'Receive itemized digital and PDF quotations covering materials, labor, and validity before any commitment.',
                },
                {
                  num: '03.',
                  title: 'Verified Scheduling',
                  desc: 'Book consultations online with conflict-free time slots and clear appointment status tracking.',
                },
                {
                  num: '04.',
                  title: 'End-to-End Accountability',
                  desc: 'Track inquiries, approved quotations, and ongoing renovation milestones directly from your customer account.',
                },
              ].map((pillar) => (
                <div key={pillar.num} className="border-t border-white/15 pt-5">
                  <h3 className="font-serif text-lg text-white mb-2">
                    <span className="text-[#D4AF37] mr-2 font-sans text-sm font-semibold">{pillar.num}</span>
                    {pillar.title}
                  </h3>
                  <p className="text-sm text-white/70 leading-relaxed">{pillar.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {testimonials.length > 0 && (
            <div className="pt-12 border-t border-white/10">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-8">
                <h3 className="font-serif text-2xl text-white">Client Reflections</h3>
                {testimonials.some((t) => t.isDemo) && (
                  <p className="text-xs text-[#E6C875]/80">
                    Entries labeled DEMO are editable showcase placeholders until replaced by verified client reviews.
                  </p>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {testimonials.slice(0, 3).map((t) => (
                  <blockquote key={t.id} className="bg-white/[0.04] border border-white/10 p-6 flex flex-col justify-between">
                    <p className="text-sm text-white/85 leading-relaxed mb-6">&ldquo;{t.quote}&rdquo;</p>
                    <footer className="text-xs">
                      <p className="font-semibold text-[#E6C875]">{t.authorName}</p>
                      <p className="text-white/60 mt-0.5">
                        {t.authorRole}
                        {t.projectTitle ? ` · ${t.projectTitle}` : ''}
                      </p>
                    </footer>
                  </blockquote>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 6. Direct Contact & Quick Inquiry Section */}
      <section className="py-20 bg-[#F8F6F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 space-y-5">
            <p className="text-xs tracking-[0.2em] uppercase text-[#B08D26] font-medium">Start Your Project</p>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#111111]">
              Speak With Our Showroom Specialists
            </h2>
            <p className="text-sm text-[#252525]/75 leading-relaxed">
              Have a question about custom dimensions, finishes, or full-room renovations? Send us a quick inquiry or request a formal itemized quotation.
            </p>
            <div className="pt-2 space-y-3 text-sm">
              <p className="flex items-center gap-2.5 text-[#111111] font-medium tabular-nums">
                <Phone className="w-4 h-4 text-[#B08D26]" />
                <a href={`tel:${settings.phone.replace(/\s+/g, '')}`}>{settings.phone}</a>
              </p>
              <p className="text-xs text-[#252525]/65">{settings.operatingHours}</p>
            </div>
            <div className="pt-3 flex flex-wrap gap-3">
              <Link
                to="/quotation"
                className="px-5 py-2.5 bg-[#111111] text-white text-xs font-medium hover:bg-[#252525] transition-colors"
              >
                Full Quotation Form
              </Link>
              <Link
                to="/booking"
                className="px-5 py-2.5 border border-[#111111]/25 text-[#111111] text-xs font-medium hover:bg-white transition-colors"
              >
                Book Consultation
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-[#111111]/10 p-6 sm:p-8">
            {submittedRef ? (
              <div className="py-6 space-y-3">
                <p className="text-xs uppercase tracking-widest text-[#B08D26] font-semibold">Inquiry Recorded</p>
                <h3 className="font-serif text-2xl text-[#111111]">Thank you for reaching out</h3>
                <p className="text-sm text-[#252525]/75">
                  Your reference number is <span className="font-mono font-semibold text-[#111111]">{submittedRef}</span>. Our team has been notified in the management dashboard.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmittedRef(null)}
                  className="mt-2 px-4 py-2 text-xs font-medium border border-[#111111]/20 hover:bg-[#F8F6F0]"
                >
                  Send Another Inquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleQuickInquiry} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#252525] mb-1.5">Full Name *</label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={quickForm.customerName}
                      onChange={(e) => setQuickForm({ ...quickForm, customerName: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20 focus:border-[#111111] focus:outline-none"
                      placeholder="Juan Dela Cruz"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#252525] mb-1.5">Contact Number *</label>
                    <input
                      type="tel"
                      required
                      maxLength={40}
                      value={quickForm.customerPhone}
                      onChange={(e) => setQuickForm({ ...quickForm, customerPhone: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20 focus:border-[#111111] focus:outline-none"
                      placeholder="09XX XXX XXXX"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#252525] mb-1.5">Email Address *</label>
                  <input
                    type="email"
                    required
                    maxLength={254}
                    value={quickForm.customerEmail}
                    onChange={(e) => setQuickForm({ ...quickForm, customerEmail: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20 focus:border-[#111111] focus:outline-none"
                    placeholder="name@example.com"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#252525] mb-1.5">How can we help? *</label>
                  <textarea
                    required
                    rows={3}
                    maxLength={2000}
                    value={quickForm.message}
                    onChange={(e) => setQuickForm({ ...quickForm, message: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20 focus:border-[#111111] focus:outline-none"
                    placeholder="Tell us about the furniture piece or space you are planning..."
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-[#111111] text-white text-sm font-medium hover:bg-[#252525] disabled:opacity-50 transition-colors"
                >
                  <Send className="w-4 h-4" />
                  {submitting ? 'Sending...' : 'Submit Inquiry'}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
