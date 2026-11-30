import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Download, LogOut, Printer, ShieldCheck } from 'lucide-react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { useShowroom } from '../../context/ShowroomContext';
import { db } from '../../firebase/config';
import {
  cancelBookingAsCustomer,
  fetchCustomerBookings,
  fetchCustomerInquiries,
  fetchCustomerProjects,
  fetchCustomerQuotations,
  markNotificationRead,
  respondToQuotationAsCustomer,
} from '../../services/firestoreService';
import type { AppNotification, Booking, Inquiry, Project, Quotation } from '../../types';
import { exportQuotationPdf, formatCurrency, formatTimestamp } from '../../utils/format';
import { useUiFeedback } from '../../components/common/UiPrimitives';

export function AccountPage() {
  const {
    user,
    profile,
    authReady,
    role,
    isStaff,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    sendResetPassword,
    resendVerificationEmail,
    updateOwnProfile,
    logout,
  } = useAuth();
  const { settings } = useShowroom();
  const { notify, confirm } = useUiFeedback();

  // Auth form state
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'reset'>('login');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authPhone, setAuthPhone] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Portal tabs & live records
  const [activeTab, setActiveTab] = useState<'quotations' | 'bookings' | 'inquiries' | 'projects' | 'notifications' | 'profile'>('quotations');
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [decisionNotes, setDecisionNotes] = useState<Record<string, string>>({});

  // Profile editor
  const [profileForm, setProfileForm] = useState({
    displayName: profile?.displayName || '',
    phone: profile?.phone || '',
    address: profile?.address || '',
  });

  useEffect(() => {
    if (profile) {
      setProfileForm({
        displayName: profile.displayName || '',
        phone: profile.phone || '',
        address: profile.address || '',
      });
    }
  }, [profile]);

  const loadCustomerRecords = useCallback(async () => {
    if (!user) return;
    setLoadingData(true);
    try {
      const [qts, bks, inqs, prjs] = await Promise.all([
        fetchCustomerQuotations(user.uid).catch(() => []),
        fetchCustomerBookings(user.uid).catch(() => []),
        fetchCustomerInquiries(user.uid).catch(() => []),
        fetchCustomerProjects(user.uid).catch(() => []),
      ]);
      setQuotations(qts);
      setBookings(bks);
      setInquiries(inqs);
      setProjects(prjs);
    } finally {
      setLoadingData(false);
    }
  }, [user]);

  useEffect(() => {
    if (!authReady || !user) return;
    void loadCustomerRecords();

    const ntfQuery = query(
      collection(db, 'notifications'),
      where('recipientRole', '==', 'CUSTOMER'),
      where('recipientUid', '==', user.uid)
    );
    const unsub = onSnapshot(
      ntfQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }) as AppNotification)
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setNotifications(list);
      },
      () => {
        setNotifications([]);
      }
    );
    return () => unsub();
  }, [authReady, user, loadCustomerRecords]);

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
      notify('Signed in successfully.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled or failed.';
      setAuthError(msg);
      notify(msg, 'error');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError(null);
    try {
      if (authMode === 'login') {
        await signInWithEmail(authEmail, authPassword);
        notify('Signed in successfully.', 'success');
      } else if (authMode === 'register') {
        if (authPassword.length < 6) {
          notify('Password must be at least 6 characters.', 'error');
          return;
        }
        await registerWithEmail({ name: authName, email: authEmail, password: authPassword, phone: authPhone });
        notify('Account created. Verification email sent.', 'success');
      } else {
        await sendResetPassword(authEmail);
        notify('Password reset instructions sent to your email.', 'success');
        setAuthMode('login');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      setAuthError(msg);
      notify(msg, 'error');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleQuotationDecision = async (q: Quotation, decision: 'Accepted' | 'Declined') => {
    const ok = await confirm({
      title: `${decision === 'Accepted' ? 'Accept' : 'Decline'} Quotation ${q.referenceNumber}?`,
      message:
        decision === 'Accepted'
          ? 'Accepting confirms you agree with the quoted scope and pricing. Note: acceptance is not an automatic payment confirmation; MJ Golden Home’s will coordinate official payment separately.'
          : 'Are you sure you want to decline this quotation?',
      confirmLabel: decision === 'Accepted' ? 'Accept Quotation' : 'Decline Quotation',
      destructive: decision === 'Declined',
    });
    if (!ok) return;
    try {
      await respondToQuotationAsCustomer(q, decision, decisionNotes[q.id] || '');
      notify(`Quotation ${q.referenceNumber} marked as ${decision}.`, 'success');
      await loadCustomerRecords();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update quotation.', 'error');
    }
  };

  const handleCancelBooking = async (b: Booking) => {
    const ok = await confirm({
      title: `Cancel Consultation ${b.referenceNumber}?`,
      message: `Cancel your scheduled session for ${b.preferredDate} at ${b.preferredTime}?`,
      confirmLabel: 'Cancel Booking',
      destructive: true,
    });
    if (!ok) return;
    try {
      await cancelBookingAsCustomer(b);
      notify('Consultation cancelled.', 'success');
      await loadCustomerRecords();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to cancel booking.', 'error');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateOwnProfile(profileForm);
      notify('Profile updated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update profile.', 'error');
    }
  };

  if (!authReady) {
    return <div className="max-w-4xl mx-auto px-6 py-20 text-sm text-[#252525]/60">Loading account session...</div>;
  }

  // Unauthenticated View
  if (!user) {
    return (
      <div className="bg-[#F8F6F0] min-h-[80vh] py-16 px-4">
        <div className="max-w-md mx-auto bg-white border border-[#111111]/12 p-8 space-y-6">
          <div>
            <p className="text-xs tracking-[0.2em] uppercase text-[#B08D26] font-medium mb-1">Client &amp; Staff Portal</p>
            <h1 className="font-serif text-3xl text-[#111111]">
              {authMode === 'login' ? 'Sign In' : authMode === 'register' ? 'Create Account' : 'Reset Password'}
            </h1>
            <p className="text-xs text-[#252525]/70 mt-1.5">
              Track quotations, download PDFs, manage consultation appointments, and receive project updates.
            </p>
          </div>

          {authError && (
            <div className="p-3.5 bg-red-50 border border-red-200 text-xs text-red-900 leading-relaxed space-y-1.5">
              <p>{authError}</p>
              {authError.includes('Authorized Domains') && (
                <a
                  href="https://console.firebase.google.com/project/genial-proton-m01dl/authentication/settings"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block underline font-medium text-[#111111]"
                >
                  Open Firebase Authorized Domains Settings →
                </a>
              )}
            </div>
          )}

          <button
            type="button"
            disabled={authBusy}
            onClick={handleGoogleSignIn}
            className="w-full py-3 px-4 bg-[#111111] text-white text-sm font-medium hover:bg-[#252525] disabled:opacity-50 transition-colors"
          >
            {authBusy ? 'Signing In...' : 'Continue with Google'}
          </button>

          <div className="flex items-center gap-3 text-xs text-[#252525]/45">
            <div className="flex-1 h-px bg-[#111111]/10" />
            <span>or use email</span>
            <div className="flex-1 h-px bg-[#111111]/10" />
          </div>

          <form onSubmit={handleEmailAuth} className="space-y-3.5">
            {authMode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-medium mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Contact Number</label>
                  <input
                    type="tel"
                    value={authPhone}
                    onChange={(e) => setAuthPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20"
                  />
                </div>
              </>
            )}
            <div>
              <label className="block text-xs font-medium mb-1">Email Address *</label>
              <input
                type="email"
                required
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20"
              />
            </div>
            {authMode !== 'reset' && (
              <div>
                <label className="block text-xs font-medium mb-1">Password *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20"
                />
              </div>
            )}
            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-2.5 border border-[#111111] text-[#111111] text-sm font-medium hover:bg-[#F8F6F0] disabled:opacity-50"
            >
              {authMode === 'login' ? 'Sign In with Email' : authMode === 'register' ? 'Register Account' : 'Send Reset Link'}
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#252525]/70 pt-2 border-t border-[#111111]/10">
            {authMode !== 'register' ? (
              <button type="button" onClick={() => setAuthMode('register')} className="underline hover:text-[#111111]">
                Create customer account
              </button>
            ) : (
              <button type="button" onClick={() => setAuthMode('login')} className="underline hover:text-[#111111]">
                Already have an account? Sign in
              </button>
            )}
            {authMode !== 'reset' && (
              <button type="button" onClick={() => setAuthMode('reset')} className="underline hover:text-[#111111]">
                Forgot password?
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="bg-white min-h-screen">
      <section className="bg-[#F8F6F0] border-b border-[#111111]/10 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#252525]/65 mb-1">
              Customer Portal · Role: <span className="font-semibold text-[#111111]">{role}</span>
            </p>
            <h1 className="font-serif text-3xl text-[#111111]">Welcome, {profile?.displayName || user.email}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {isStaff && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#111111] text-white text-xs font-medium hover:bg-[#252525]"
              >
                <ShieldCheck className="w-4 h-4 text-[#D4AF37]" /> Open Admin Dashboard
              </Link>
            )}
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-[#111111]/20 text-xs font-medium text-[#111111] hover:bg-white"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </section>

      {!user.emailVerified && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-3 text-xs text-amber-900">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <span>Please verify your email address ({user.email}) to unlock all account protections.</span>
            <button
              type="button"
              onClick={async () => {
                try {
                  await resendVerificationEmail();
                  notify('Verification email sent.', 'success');
                } catch (err) {
                  notify(err instanceof Error ? err.message : 'Could not send email.', 'error');
                }
              }}
              className="underline font-semibold"
            >
              Resend Verification Email
            </button>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-5 border-b border-[#111111]/10 mb-8">
          {[
            { id: 'quotations', label: `Quotations (${quotations.length})` },
            { id: 'bookings', label: `Consultations (${bookings.length})` },
            { id: 'inquiries', label: `Inquiries (${inquiries.length})` },
            { id: 'projects', label: `Projects (${projects.length})` },
            { id: 'notifications', label: `Notifications${unreadCount > 0 ? ` (${unreadCount} new)` : ''}` },
            { id: 'profile', label: 'Profile Settings' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                activeTab === tab.id ? 'bg-[#111111] text-white' : 'bg-[#F8F6F0] text-[#252525] hover:bg-[#111111]/10'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loadingData && <p className="text-xs text-[#252525]/60 mb-4">Syncing your records...</p>}

        {/* QUOTATIONS TAB */}
        {activeTab === 'quotations' && (
          <div className="space-y-6">
            {quotations.length === 0 ? (
              <div className="p-10 border border-[#111111]/10 bg-[#F8F6F0]/40 text-center space-y-3">
                <h2 className="font-serif text-2xl text-[#111111]">No quotations yet</h2>
                <p className="text-sm text-[#252525]/70">Submit a quotation request for catalog or custom furniture.</p>
                <Link to="/quotation" className="inline-block px-5 py-2.5 bg-[#111111] text-white text-xs font-medium">
                  Request a Quotation
                </Link>
              </div>
            ) : (
              quotations.map((q) => (
                <div key={q.id} className="border border-[#111111]/12 p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#111111]/10">
                    <div>
                      <p className="text-xs font-mono text-[#252525]/60">
                        {q.referenceNumber} · Submitted {formatTimestamp(q.createdAt)} · Status:{' '}
                        <span className="font-sans font-semibold text-[#111111]">{q.status}</span>
                      </p>
                      <h3 className="font-serif text-xl text-[#111111] mt-1">
                        {q.productName || q.serviceName || `${q.itemType} Request`} (Qty: {q.quantity})
                      </h3>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {q.totalAmount !== undefined && q.totalAmount !== null && (
                        <>
                          <button
                            type="button"
                            onClick={() => exportQuotationPdf(q, settings)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#111111]/20 text-xs font-medium hover:bg-[#F8F6F0]"
                          >
                            <Download className="w-3.5 h-3.5" /> PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#111111]/20 text-xs font-medium hover:bg-[#F8F6F0]"
                          >
                            <Printer className="w-3.5 h-3.5" /> Print
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <p className="text-sm text-[#252525]/80">{q.projectDescription}</p>

                  {/* Formal Breakdown when prepared by Admin */}
                  {q.items && q.items.length > 0 && (
                    <div className="bg-[#F8F6F0] p-5 border border-[#111111]/8 space-y-3">
                      <p className="text-xs font-semibold text-[#111111]">Itemized Quotation Breakdown</p>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="border-b border-[#111111]/15 text-left text-[#252525]/65">
                              <th className="py-2">Description</th>
                              <th className="py-2 text-right">Qty</th>
                              <th className="py-2 text-right">Unit Price</th>
                              <th className="py-2 text-right">Total</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#111111]/8 tabular-nums">
                            {q.items.map((item, idx) => (
                              <tr key={idx}>
                                <td className="py-2 pr-4">{item.description}</td>
                                <td className="py-2 text-right">{item.quantity}</td>
                                <td className="py-2 text-right">{formatCurrency(item.unitPrice, settings.currency)}</td>
                                <td className="py-2 text-right font-medium">{formatCurrency(item.total, settings.currency)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <div className="pt-3 border-t border-[#111111]/15 text-xs space-y-1 text-right tabular-nums">
                        <p>Subtotal: {formatCurrency(q.subtotal ?? 0, settings.currency)}</p>
                        {(q.laborCost ?? 0) > 0 && <p>Labor Cost: {formatCurrency(q.laborCost, settings.currency)}</p>}
                        {(q.additionalCharges ?? 0) > 0 && (
                          <p>Additional Charges: {formatCurrency(q.additionalCharges, settings.currency)}</p>
                        )}
                        {(q.discount ?? 0) > 0 && <p>Discount: -{formatCurrency(q.discount, settings.currency)}</p>}
                        <p className="text-base font-semibold text-[#111111] pt-1">
                          Total Amount: {formatCurrency(q.totalAmount ?? 0, settings.currency)}
                        </p>
                        {q.validityDate && <p className="text-[#252525]/65">Valid Until: {q.validityDate}</p>}
                      </div>
                    </div>
                  )}

                  {/* Customer Accept / Decline Action when Sent */}
                  {q.status === 'Sent' && (
                    <div className="bg-white border border-[#D4AF37]/60 p-5 space-y-3">
                      <p className="text-xs font-semibold text-[#111111]">Respond to This Quotation</p>
                      <p className="text-xs text-[#252525]/70">
                        Accepting confirms your approval of the scope and pricing. Payment is coordinated separately with our showroom team and is not processed automatically.
                      </p>
                      <input
                        type="text"
                        placeholder="Optional note or preferred schedule..."
                        value={decisionNotes[q.id] || ''}
                        onChange={(e) => setDecisionNotes({ ...decisionNotes, [q.id]: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-[#111111]/20"
                      />
                      <div className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          onClick={() => void handleQuotationDecision(q, 'Accepted')}
                          className="px-5 py-2.5 bg-[#111111] text-white text-xs font-medium hover:bg-[#252525]"
                        >
                          Accept Quotation
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleQuotationDecision(q, 'Declined')}
                          className="px-5 py-2.5 border border-red-700/40 text-red-700 text-xs font-medium hover:bg-red-50"
                        >
                          Decline Quotation
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* BOOKINGS TAB */}
        {activeTab === 'bookings' && (
          <div className="space-y-4">
            {bookings.length === 0 ? (
              <div className="p-10 border border-[#111111]/10 bg-[#F8F6F0]/40 text-center space-y-3">
                <h2 className="font-serif text-2xl text-[#111111]">No consultation bookings yet</h2>
                <Link to="/booking" className="inline-block px-5 py-2.5 bg-[#111111] text-white text-xs font-medium">
                  Book Consultation
                </Link>
              </div>
            ) : (
              bookings.map((b) => (
                <div key={b.id} className="border border-[#111111]/12 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-mono text-[#252525]/60">
                      {b.referenceNumber} · Status: <span className="font-sans font-semibold text-[#111111]">{b.status}</span>
                    </p>
                    <h3 className="font-serif text-lg text-[#111111]">{b.serviceName}</h3>
                    <p className="text-xs text-[#252525]/75 tabular-nums">
                      Schedule: {b.rescheduledDate || b.preferredDate} at {b.rescheduledTime || b.preferredTime}
                    </p>
                  </div>
                  {['Pending', 'Confirmed', 'Rescheduled'].includes(b.status) && (
                    <button
                      type="button"
                      onClick={() => void handleCancelBooking(b)}
                      className="px-4 py-2 border border-red-700/35 text-red-700 text-xs font-medium hover:bg-red-50 shrink-0"
                    >
                      Cancel Appointment
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* INQUIRIES TAB */}
        {activeTab === 'inquiries' && (
          <div className="space-y-4">
            {inquiries.length === 0 ? (
              <p className="text-sm text-[#252525]/70">No inquiries recorded under your account yet.</p>
            ) : (
              inquiries.map((inq) => (
                <div key={inq.id} className="border border-[#111111]/12 p-5 space-y-2">
                  <p className="text-xs font-mono text-[#252525]/60">
                    {inq.referenceNumber} · {inq.inquiryType} · {formatTimestamp(inq.createdAt)} · Status:{' '}
                    <span className="font-sans font-semibold text-[#111111]">{inq.leadStatus}</span>
                  </p>
                  {inq.relatedItemName && <p className="text-sm font-medium text-[#111111]">{inq.relatedItemName}</p>}
                  <p className="text-sm text-[#252525]/80">{inq.message}</p>
                </div>
              ))
            )}
          </div>
        )}

        {/* PROJECTS TAB */}
        {activeTab === 'projects' && (
          <div className="space-y-5">
            {projects.length === 0 ? (
              <p className="text-sm text-[#252525]/70">
                Active project updates appear here once an accepted quotation is converted into a project with client tracking enabled.
              </p>
            ) : (
              projects.map((p) => (
                <div key={p.id} className="border border-[#111111]/12 p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-mono text-[#252525]/60">
                        {p.referenceNumber} · {p.status}
                      </p>
                      <h3 className="font-serif text-xl text-[#111111]">{p.projectName}</h3>
                    </div>
                    <p className="text-sm font-semibold tabular-nums">{p.progressPercentage}% Complete</p>
                  </div>
                  <div className="w-full h-2 bg-[#F8F6F0] overflow-hidden">
                    <div className="h-full bg-[#D4AF37]" style={{ width: `${p.progressPercentage}%` }} />
                  </div>
                  {p.milestones && p.milestones.length > 0 && (
                    <ul className="space-y-2 text-xs">
                      {p.milestones.map((m, idx) => (
                        <li key={idx} className="flex items-center justify-between py-1 border-b border-[#111111]/6">
                          <span className={m.completed ? 'line-through text-[#252525]/55' : 'text-[#111111]'}>
                            {m.completed ? '✓ ' : '○ '} {m.title}
                          </span>
                          <span className="text-[#252525]/60 tabular-nums">{m.dueDate}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* NOTIFICATIONS TAB */}
        {activeTab === 'notifications' && (
          <div className="space-y-3">
            {notifications.length === 0 ? (
              <p className="text-sm text-[#252525]/70">You have no notifications yet.</p>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`border p-4 flex items-start justify-between gap-4 ${
                    n.isRead ? 'border-[#111111]/10 bg-white' : 'border-[#D4AF37]/60 bg-[#F8F6F0]'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-[#252525]/60">
                      <Bell className="w-3.5 h-3.5 text-[#B08D26]" />
                      <span>{formatTimestamp(n.createdAt)}</span>
                      {!n.isRead && <span className="font-semibold text-[#111111]">· Unread</span>}
                    </div>
                    <p className="text-sm font-semibold text-[#111111]">{n.title}</p>
                    <p className="text-xs text-[#252525]/80">{n.message}</p>
                  </div>
                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={() => void markNotificationRead(n.id)}
                      className="text-xs underline text-[#111111] shrink-0"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* PROFILE TAB */}
        {activeTab === 'profile' && (
          <form onSubmit={handleSaveProfile} className="max-w-lg space-y-4 border border-[#111111]/12 p-6">
            <h2 className="font-serif text-2xl text-[#111111]">Personal Profile</h2>
            <div>
              <label className="block text-xs font-medium mb-1">Full Name</label>
              <input
                type="text"
                required
                maxLength={120}
                value={profileForm.displayName}
                onChange={(e) => setProfileForm({ ...profileForm, displayName: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Email Address</label>
              <input
                type="email"
                disabled
                value={user.email || ''}
                className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/10 bg-[#F8F6F0] text-[#252525]/65"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Phone Number</label>
              <input
                type="tel"
                maxLength={40}
                value={profileForm.phone}
                onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Delivery / Project Address</label>
              <textarea
                rows={3}
                maxLength={300}
                value={profileForm.address}
                onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20"
              />
            </div>
            <button type="submit" className="px-6 py-2.5 bg-[#111111] text-white text-xs font-medium hover:bg-[#252525]">
              Save Profile Changes
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
