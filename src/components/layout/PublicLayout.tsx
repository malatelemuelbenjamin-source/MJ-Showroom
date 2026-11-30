import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Menu, Phone, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useShowroom } from '../../context/ShowroomContext';
import { sanitizeExternalUrl } from '../../utils/format';
import { AiAssistantWidget } from '../public/AiAssistantWidget';

export function PublicLayout() {
  const { settings, isUsingPreviewCatalog } = useShowroom();
  const { user, isStaff } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const location = useLocation();

  if (settings.maintenanceMode && !isStaff) {
    return (
      <div className="min-h-screen bg-[#F8F6F0] flex flex-col items-center justify-center p-8 text-center">
        <p className="text-xs tracking-[0.2em] uppercase text-[#B08D26] mb-3">Scheduled Maintenance</p>
        <h1 className="font-serif text-3xl md:text-4xl text-[#111111] mb-4">{settings.businessName}</h1>
        <p className="text-sm text-[#252525]/80 max-w-md mb-6 leading-relaxed">
          Our digital showroom is currently being updated with new collections. Please call us directly for immediate assistance.
        </p>
        <a
          href={`tel:${settings.phone.replace(/\s+/g, '')}`}
          className="px-6 py-3 bg-[#111111] text-white text-sm font-medium hover:bg-[#252525] transition-colors"
        >
          Call {settings.phone}
        </a>
        <Link to="/account" className="mt-6 text-xs text-[#252525]/60 underline hover:text-[#111111]">
          Administrator Sign In
        </Link>
      </div>
    );
  }

  const fbUrl = sanitizeExternalUrl(settings.facebookUrl);
  const messengerUrl = sanitizeExternalUrl(settings.messengerUrl);
  const igUrl = sanitizeExternalUrl(settings.instagramUrl);

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium whitespace-nowrap shrink-0 transition-colors pb-0.5 border-b ${
      isActive
        ? 'text-[#111111] border-[#D4AF37]'
        : 'text-[#252525]/75 border-transparent hover:text-[#111111] hover:border-[#111111]/30'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#252525]">
      {/* Slim Dismissible Promotional Banner (<= 36px) */}
      {settings.promoBannerEnabled && settings.promoBannerText && !bannerDismissed && (
        <div className="bg-[#111111] text-[#F8F6F0] text-xs px-4 py-2 no-print">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
            <div className="flex-1 text-center truncate">
              <span>{settings.promoBannerText}</span>
              {settings.promoBannerLink && (
                <Link
                  to={settings.promoBannerLink}
                  className="ml-2 text-[#E6C875] underline underline-offset-2 hover:text-white whitespace-nowrap"
                >
                  Learn more
                </Link>
              )}
            </div>
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              className="text-white/60 hover:text-white p-0.5 shrink-0"
              aria-label="Dismiss announcement"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Top Bar Contract: 3 strict zones */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#111111]/10 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <Link
            to="/"
            className="font-serif text-lg sm:text-xl font-semibold tracking-tight text-[#111111] whitespace-nowrap shrink-0"
          >
            MJ Golden Home&apos;s
          </Link>

          {/* Zone 2: 5 Concise Single-Line Navigation Links */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Primary Navigation">
            <NavLink to="/catalog" className={navLinkClass}>
              Catalog
            </NavLink>
            <NavLink to="/services" className={navLinkClass}>
              Services
            </NavLink>
            <NavLink to="/portfolio" className={navLinkClass}>
              Portfolio
            </NavLink>
            <NavLink to="/about" className={navLinkClass}>
              About
            </NavLink>
            <NavLink to="/contact" className={navLinkClass}>
              Contact
            </NavLink>
            <NavLink to={isStaff ? '/admin' : '/account'} className={navLinkClass}>
              {isStaff ? 'Dashboard' : user ? 'Account' : 'Sign In'}
            </NavLink>
          </nav>

          {/* Zone 3: Single Primary Action + Mobile Menu Trigger */}
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/quotation"
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-medium tracking-wide bg-[#111111] text-white hover:bg-[#252525] transition-colors whitespace-nowrap shrink-0"
            >
              Request Quote
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 text-[#111111] hover:bg-[#F8F6F0] min-h-[40px] min-w-[40px] flex items-center justify-center"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#111111]/10 bg-white px-6 py-5 space-y-4">
            <div className="flex flex-col space-y-3 text-sm font-medium">
              {[
                { to: '/catalog', label: 'Furniture Catalog' },
                { to: '/services', label: 'Interior Services' },
                { to: '/portfolio', label: 'Design Portfolio' },
                { to: '/booking', label: 'Book Consultation' },
                { to: '/about', label: 'About Us' },
                { to: '/contact', label: 'Contact Us' },
                { to: '/account', label: user ? 'My Account' : 'Sign In / Register' },
              ].map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`py-1.5 ${
                    location.pathname === item.to ? 'text-[#B08D26] font-semibold' : 'text-[#252525]'
                  }`}
                >
                  {item.label}
                </Link>
              ))}
              {isStaff && (
                <Link
                  to="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-1.5 text-[#111111] font-semibold flex items-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
                  Admin Dashboard
                </Link>
              )}
            </div>
            <div className="pt-3 border-t border-[#111111]/10 flex flex-col gap-2.5">
              <Link
                to="/quotation"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full text-center px-4 py-3 bg-[#111111] text-white text-sm font-medium"
              >
                Request a Quotation
              </Link>
              <a
                href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                className="w-full text-center px-4 py-2.5 border border-[#111111]/20 text-sm text-[#111111]"
              >
                Call {settings.phone}
              </a>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Luxury Showroom Footer */}
      <footer className="bg-[#111111] text-[#F8F6F0] border-t border-[#D4AF37]/25 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-white/10">
            <div className="md:col-span-4 space-y-4">
              <h2 className="font-serif text-xl text-white tracking-tight">{settings.businessName}</h2>
              <p className="text-sm text-[#E6C875] font-serif italic">{settings.tagline}</p>
              <p className="text-xs text-white/70 leading-relaxed max-w-sm">
                Curated home furniture, custom cabinetry, and bespoke residential interior design crafted for lasting comfort.
              </p>
              <div className="pt-1 text-sm text-white/90 flex items-center gap-2 tabular-nums">
                <Phone className="w-4 h-4 text-[#D4AF37]" />
                <a href={`tel:${settings.phone.replace(/\s+/g, '')}`} className="hover:text-[#E6C875] transition-colors">
                  {settings.phone}
                </a>
              </div>
            </div>

            <div className="md:col-span-2 space-y-3">
              <h3 className="text-xs font-semibold tracking-widest uppercase text-[#E6C875]">Showroom</h3>
              <ul className="space-y-2 text-sm text-white/75">
                <li><Link to="/catalog" className="hover:text-white transition-colors">Furniture Catalog</Link></li>
                <li><Link to="/services" className="hover:text-white transition-colors">Interior Services</Link></li>
                <li><Link to="/portfolio" className="hover:text-white transition-colors">Design Portfolio</Link></li>
                <li><Link to="/about" className="hover:text-white transition-colors">About Us</Link></li>
              </ul>
            </div>

            <div className="md:col-span-3 space-y-3">
              <h3 className="text-xs font-semibold tracking-widest uppercase text-[#E6C875]">Client Services</h3>
              <ul className="space-y-2 text-sm text-white/75">
                <li><Link to="/quotation" className="hover:text-white transition-colors">Request a Quotation</Link></li>
                <li><Link to="/booking" className="hover:text-white transition-colors">Book Consultation</Link></li>
                <li><Link to="/account" className="hover:text-white transition-colors">Customer Portal</Link></li>
                <li><Link to="/contact" className="hover:text-white transition-colors">Contact &amp; Inquiries</Link></li>
                <li><Link to="/admin" className="hover:text-white transition-colors">Management Portal</Link></li>
              </ul>
            </div>

            <div className="md:col-span-3 space-y-3">
              <h3 className="text-xs font-semibold tracking-widest uppercase text-[#E6C875]">Hours &amp; Connect</h3>
              <p className="text-sm text-white/75 leading-relaxed">
                {settings.operatingHours || 'Monday – Saturday, 9:00 AM – 6:00 PM'}
              </p>
              {settings.address && <p className="text-xs text-white/65 leading-relaxed">{settings.address}</p>}
              {settings.email && (
                <p className="text-xs text-white/75">
                  <a href={`mailto:${settings.email}`} className="hover:text-[#E6C875]">
                    {settings.email}
                  </a>
                </p>
              )}
              <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-[#E6C875]">
                {fbUrl && (
                  <a href={fbUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
                    Facebook
                  </a>
                )}
                {messengerUrl && (
                  <a href={messengerUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
                    Messenger
                  </a>
                )}
                {igUrl && (
                  <a href={igUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
                    Instagram
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/55">
            <p>© {new Date().getFullYear()} {settings.businessName}. All rights reserved.</p>
            {isUsingPreviewCatalog && (
              <p className="text-[#E6C875]/80">
                Displaying clearly marked DEMO showroom catalog items until live inventory is published by the administrator.
              </p>
            )}
          </div>
        </div>
      </footer>

      {/* Floating MJ Golden Home's AI Assistant */}
      <AiAssistantWidget />
    </div>
  );
}
