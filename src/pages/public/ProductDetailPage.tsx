import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, MessageCircle, Phone, Share2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useShowroom } from '../../context/ShowroomContext';
import { incrementProductViewCount, submitInquiry } from '../../services/firestoreService';
import { formatCurrency, sanitizeExternalUrl } from '../../utils/format';
import { SafeImage, useUiFeedback } from '../../components/common/UiPrimitives';

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { products, settings, isUsingPreviewCatalog } = useShowroom();
  const { user, profile } = useAuth();
  const { notify } = useUiFeedback();

  const product = products.find((p) => p.slug === slug || p.id === slug);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedColor, setSelectedColor] = useState('');
  const [showInquiryForm, setShowInquiryForm] = useState(false);
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [inqForm, setInqForm] = useState({
    customerName: profile?.displayName || '',
    customerEmail: profile?.email || user?.email || '',
    customerPhone: profile?.phone || '',
    message: '',
  });

  useEffect(() => {
    setActiveImageIdx(0);
    if (product) {
      setSelectedColor(product.colorOptions?.[0] || '');
      if (!isUsingPreviewCatalog) {
        void incrementProductViewCount(product.id);
      }
    }
  }, [product?.id, isUsingPreviewCatalog]);

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-24 text-center">
        <h1 className="font-serif text-3xl text-[#111111] mb-3">Furniture piece not found</h1>
        <p className="text-sm text-[#252525]/70 mb-6">
          This catalog item may have been archived or moved.
        </p>
        <Link to="/catalog" className="px-6 py-3 bg-[#111111] text-white text-sm font-medium">
          Back to Catalog
        </Link>
      </div>
    );
  }

  const images = product.images && product.images.length > 0 ? product.images : [''];
  const related = products
    .filter((p) => p.id !== product.id && p.categoryId === product.categoryId)
    .slice(0, 3);
  const messengerUrl = sanitizeExternalUrl(settings.messengerUrl);

  const handleShare = async () => {
    const shareUrl = window.location.href;
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        setCopied(true);
        notify('Product link copied to clipboard.', 'success');
        setTimeout(() => setCopied(false), 2500);
      }
    } catch {
      notify('Copy this page URL from your browser address bar to share.', 'info');
    }
  };

  const handleAvailabilityInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await submitInquiry({
        customerId: user?.uid || null,
        customerName: inqForm.customerName,
        customerEmail: inqForm.customerEmail,
        customerPhone: inqForm.customerPhone,
        inquiryType: 'Product',
        relatedItemId: product.id,
        relatedItemName: product.name,
        message: `${inqForm.message}${selectedColor ? ` [Preferred finish/color: ${selectedColor}]` : ''}`,
      });
      notify(`Availability inquiry ${res.referenceNumber} sent to our showroom team.`, 'success');
      setShowInquiryForm(false);
      setInqForm((prev) => ({ ...prev, message: '' }));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to send inquiry.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const fbShareHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.href)}`;

  return (
    <div className="bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Link
          to="/catalog"
          className="inline-flex items-center gap-2 text-xs font-medium text-[#252525]/70 hover:text-[#111111] mb-8"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Furniture Catalog
        </Link>

        {/* Contiguous PDP Split: Sticky Gallery Left, Purchase & Quote Module Right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Gallery */}
          <div className="lg:col-span-7 space-y-4">
            <div className="aspect-[4/3] bg-[#F8F6F0] border border-[#111111]/10 overflow-hidden">
              <SafeImage
                src={images[activeImageIdx]}
                alt={product.name}
                className="w-full h-full object-cover"
              />
            </div>
            {images.length > 1 && (
              <div className="grid grid-cols-4 sm:grid-cols-5 gap-3">
                {images.map((img, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setActiveImageIdx(i)}
                    className={`aspect-[4/3] overflow-hidden border transition-colors ${
                      i === activeImageIdx ? 'border-[#111111]' : 'border-[#111111]/15 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <SafeImage src={img} alt={`${product.name} view ${i + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Contiguous Purchase & Specification Module */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#252525]/65 mb-2">
                <span>{product.categoryName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{product.sku}</span>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-[#111111]">{product.availabilityStatus}</span>
              </div>
              <h1 className="font-serif text-3xl sm:text-4xl text-[#111111] leading-tight mb-3">
                {product.name}
              </h1>

              <div className="text-2xl font-semibold tabular-nums">
                {product.hidePrice ? (
                  <span className="text-[#B08D26]">Request a Quote</span>
                ) : product.discountedPrice ? (
                  <div className="flex items-baseline gap-3">
                    <span className="text-[#111111]">{formatCurrency(product.discountedPrice, settings.currency)}</span>
                    <span className="text-base text-[#252525]/45 line-through font-normal">
                      {formatCurrency(product.price, settings.currency)}
                    </span>
                  </div>
                ) : (
                  <span className="text-[#111111]">{formatCurrency(product.price, settings.currency)}</span>
                )}
              </div>
            </div>

            <p className="text-sm text-[#252525]/80 leading-relaxed">{product.description}</p>

            {/* Color / Finish Selection */}
            {product.colorOptions && product.colorOptions.length > 0 && (
              <div>
                <p className="text-xs font-medium text-[#111111] mb-2">
                  Finish / Color Options: <span className="text-[#252525]/70 font-normal">{selectedColor}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {product.colorOptions.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setSelectedColor(color)}
                      className={`px-3.5 py-2 text-xs font-medium border transition-colors ${
                        selectedColor === color
                          ? 'border-[#111111] bg-[#111111] text-white'
                          : 'border-[#111111]/20 text-[#252525] hover:border-[#111111]'
                      }`}
                    >
                      {color}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Specifications Table */}
            <dl className="border-t border-b border-[#111111]/10 divide-y divide-[#111111]/8 text-sm">
              {product.dimensions && (
                <div className="py-3 grid grid-cols-3 gap-4">
                  <dt className="text-xs text-[#252525]/60">Dimensions</dt>
                  <dd className="col-span-2 text-xs text-[#111111] font-medium">{product.dimensions}</dd>
                </div>
              )}
              {product.material && (
                <div className="py-3 grid grid-cols-3 gap-4">
                  <dt className="text-xs text-[#252525]/60">Materials</dt>
                  <dd className="col-span-2 text-xs text-[#111111] font-medium">{product.material}</dd>
                </div>
              )}
              <div className="py-3 grid grid-cols-3 gap-4">
                <dt className="text-xs text-[#252525]/60">Availability</dt>
                <dd className="col-span-2 text-xs text-[#111111] font-medium tabular-nums">
                  {product.isMadeToOrder
                    ? 'Made to Order (Custom Fabrication)'
                    : `${product.availabilityStatus}${
                        product.stockQuantity !== null && product.stockQuantity !== undefined
                          ? ` (${product.stockQuantity} unit${product.stockQuantity === 1 ? '' : 's'})`
                          : ''
                      }`}
                </dd>
              </div>
              {product.customizationOptions && (
                <div className="py-3 grid grid-cols-3 gap-4">
                  <dt className="text-xs text-[#252525]/60">Customization</dt>
                  <dd className="col-span-2 text-xs text-[#252525]/85">{product.customizationOptions}</dd>
                </div>
              )}
            </dl>

            {/* Primary Actions */}
            <div className="space-y-3">
              <Link
                to={`/quotation?productId=${encodeURIComponent(product.id)}&productName=${encodeURIComponent(product.name)}`}
                className="w-full block text-center px-6 py-3.5 bg-[#111111] text-white text-sm font-medium hover:bg-[#252525] transition-colors"
              >
                Request Product Quotation
              </Link>
              <button
                type="button"
                onClick={() => setShowInquiryForm((v) => !v)}
                className="w-full px-6 py-3 border border-[#111111]/25 text-[#111111] text-sm font-medium hover:bg-[#F8F6F0] transition-colors"
              >
                {showInquiryForm ? 'Close Availability Form' : 'Ask About Availability'}
              </button>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
                <a
                  href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 border border-[#111111]/15 text-xs font-medium text-[#111111] hover:bg-[#F8F6F0]"
                >
                  <Phone className="w-3.5 h-3.5 text-[#B08D26]" /> Call Showroom
                </a>
                {messengerUrl ? (
                  <a
                    href={messengerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 border border-[#111111]/15 text-xs font-medium text-[#111111] hover:bg-[#F8F6F0]"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-[#B08D26]" /> Messenger
                  </a>
                ) : (
                  <Link
                    to="/contact"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 border border-[#111111]/15 text-xs font-medium text-[#111111] hover:bg-[#F8F6F0]"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-[#B08D26]" /> Message Us
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => void handleShare()}
                  className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 border border-[#111111]/15 text-xs font-medium text-[#111111] hover:bg-[#F8F6F0]"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Share2 className="w-3.5 h-3.5 text-[#B08D26]" />}
                  {copied ? 'Copied' : 'Share Link'}
                </button>
              </div>
              <div className="text-right">
                <a
                  href={fbShareHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-[#252525]/60 underline hover:text-[#111111]"
                >
                  Share on Facebook
                </a>
              </div>
            </div>

            {/* Inline Availability Inquiry Form */}
            {showInquiryForm && (
              <form
                onSubmit={handleAvailabilityInquiry}
                className="p-5 bg-[#F8F6F0] border border-[#111111]/15 space-y-3"
              >
                <h3 className="font-serif text-lg text-[#111111]">Ask About This Piece</h3>
                <input
                  type="text"
                  required
                  placeholder="Your Full Name *"
                  value={inqForm.customerName}
                  onChange={(e) => setInqForm({ ...inqForm, customerName: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#111111]/20"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="tel"
                    required
                    placeholder="Phone Number *"
                    value={inqForm.customerPhone}
                    onChange={(e) => setInqForm({ ...inqForm, customerPhone: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-white border border-[#111111]/20"
                  />
                  <input
                    type="email"
                    required
                    placeholder="Email Address *"
                    value={inqForm.customerEmail}
                    onChange={(e) => setInqForm({ ...inqForm, customerEmail: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-white border border-[#111111]/20"
                  />
                </div>
                <textarea
                  required
                  rows={3}
                  placeholder="Ask about stock lead time, custom dimensions, or delivery..."
                  value={inqForm.message}
                  onChange={(e) => setInqForm({ ...inqForm, message: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#111111]/20"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 bg-[#111111] text-white text-xs font-medium hover:bg-[#252525] disabled:opacity-50"
                >
                  {submitting ? 'Submitting...' : 'Send Availability Inquiry'}
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Related Products */}
        {related.length > 0 && (
          <section className="mt-20 pt-12 border-t border-[#111111]/10">
            <h2 className="font-serif text-2xl text-[#111111] mb-8">Related Pieces in {product.categoryName}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
              {related.map((item) => (
                <Link key={item.id} to={`/catalog/${item.slug}`} className="group block">
                  <div className="aspect-[4/3] bg-[#F8F6F0] border border-[#111111]/10 overflow-hidden mb-3">
                    <SafeImage
                      src={item.images?.[0]}
                      alt={item.name}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </div>
                  <h3 className="font-serif text-base text-[#111111] group-hover:text-[#B08D26]">{item.name}</h3>
                  <p className="text-xs text-[#252525]/70 mt-1 tabular-nums">
                    {item.hidePrice ? 'Request a Quote' : formatCurrency(item.discountedPrice ?? item.price, settings.currency)}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
