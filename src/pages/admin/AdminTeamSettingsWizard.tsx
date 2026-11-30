import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  RefreshCw,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useShowroom } from '../../context/ShowroomContext';
import { SafeImage, useUiFeedback } from '../../components/common/UiPrimitives';
import {
  fetchActivityLogs,
  fetchAllBookings,
  fetchAllInquiries,
  fetchAllQuotations,
  fetchAllUsers,
  saveBusinessSettings,
  seedDemoData,
  updateUserRole,
} from '../../services/firestoreService';
import { uploadImageToStorage } from '../../services/storageService';
import type {
  ActivityLog,
  Booking,
  BusinessSettings,
  Inquiry,
  Quotation,
  UserRecord,
  UserRole,
} from '../../types';
import { exportRowsToCsv, formatTimestampDateTime } from '../../utils/format';

// ==================== CUSTOMERS, STAFF RBAC & AUDIT LOGS ====================

export function AdminCustomersAndStaffPage() {
  const { user, role, isAdmin, isOwner } = useAuth();
  const { notify, confirm } = useUiFeedback();

  const [tab, setTab] = useState<'customers' | 'staff' | 'logs'>('customers');
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);

  const loadData = async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [uList, inqList, qtList, bkList, logList] = await Promise.all([
        fetchAllUsers(),
        fetchAllInquiries(),
        fetchAllQuotations(),
        fetchAllBookings(),
        fetchActivityLogs().catch(() => []),
      ]);
      setUsers(uList);
      setInquiries(inqList);
      setQuotations(qtList);
      setBookings(bkList);
      setLogs(logList);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load directory.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <div className="bg-white border border-[#111111]/15 p-10 text-center space-y-3 max-w-lg mx-auto mt-8">
        <ShieldAlert className="w-8 h-8 text-red-700 mx-auto" />
        <h2 className="font-serif text-2xl text-[#111111]">Administrator Access Required</h2>
        <p className="text-xs text-[#252525]/75">
          Customer directories, staff role assignments, and audit logs are restricted to Owner and Admin accounts.
        </p>
      </div>
    );
  }

  const handleRoleChange = async (target: UserRecord, newRole: UserRole, newActive: boolean) => {
    if (!user || !isOwner) {
      notify('Only the Owner account can change user roles or account status.', 'error');
      return;
    }
    if (target.uid === user.uid && newRole !== 'OWNER') {
      notify('You cannot downgrade your own Owner account.', 'error');
      return;
    }
    const ok = await confirm({
      title: `Update ${target.displayName}?`,
      message: `Set role to ${newRole} and status to ${newActive ? 'Active' : 'Inactive'}.`,
      confirmLabel: 'Apply Change',
    });
    if (!ok) return;

    setUpdatingUid(target.uid);
    try {
      await updateUserRole(target.uid, newRole, newActive, {
        uid: user.uid,
        email: user.email || '',
        role,
      });
      notify(`Updated ${target.email} to ${newRole}.`, 'success');
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update user role.', 'error');
    } finally {
      setUpdatingUid(null);
    }
  };

  const customerStatsMap = useMemo(() => {
    const map = new Map<string, { inquiries: number; quotations: number; bookings: number }>();
    const bump = (email: string | undefined, key: 'inquiries' | 'quotations' | 'bookings') => {
      if (!email) return;
      const k = email.toLowerCase();
      const cur = map.get(k) || { inquiries: 0, quotations: 0, bookings: 0 };
      cur[key] += 1;
      map.set(k, cur);
    };
    inquiries.forEach((i) => bump(i.customerEmail, 'inquiries'));
    quotations.forEach((q) => bump(q.customerEmail, 'quotations'));
    bookings.forEach((b) => bump(b.customerEmail, 'bookings'));
    return map;
  }, [inquiries, quotations, bookings]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (tab === 'customers' && u.role !== 'CUSTOMER') return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q)
      );
    });
  }, [users, search, tab]);

  const handleExportCustomers = () => {
    const rows = users
      .filter((u) => u.role === 'CUSTOMER')
      .map((u) => {
        const stats = customerStatsMap.get(u.email.toLowerCase()) || { inquiries: 0, quotations: 0, bookings: 0 };
        return [u.displayName, u.email, u.phone || '', u.address || '', stats.inquiries, stats.quotations, stats.bookings];
      });
    exportRowsToCsv(
      `mj-golden-home-customers-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Name', 'Email', 'Phone', 'Address', 'Inquiries', 'Quotations', 'Bookings'],
      rows
    );
    notify(`Exported ${rows.length} customer record(s).`, 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-[#B08D26] font-medium">Directory & Governance</p>
          <h1 className="font-serif text-3xl text-[#111111] mt-1">Customers, Staff RBAC & Audit Logs</h1>
        </div>
        <div className="flex items-center gap-2">
          {tab === 'customers' && (
            <button
              type="button"
              onClick={handleExportCustomers}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#111111]/15 bg-white text-xs font-medium text-[#111111]"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#111111]/15 bg-white text-xs font-medium text-[#111111]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#111111]/10 pb-3">
        <div className="inline-flex border border-[#111111]/15 bg-white">
          {[
            { id: 'customers', label: `Customers (${users.filter((u) => u.role === 'CUSTOMER').length})` },
            { id: 'staff', label: `Team & Roles (${users.length})` },
            { id: 'logs', label: `Audit Logs (${logs.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as 'customers' | 'staff' | 'logs')}
              className={`px-4 py-2 text-xs font-medium ${
                tab === t.id ? 'bg-[#111111] text-white' : 'text-[#252525]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab !== 'logs' && (
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#252525]/40 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, or phone..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-[#111111]/15 bg-white"
            />
          </div>
        )}
      </div>

      {tab === 'staff' && (
        <div className="bg-[#F8F6F0] border border-[#D4AF37]/40 p-4 text-xs text-[#252525]/85 leading-relaxed">
          <strong className="text-[#111111]">How to onboard new Staff or Admins securely:</strong> Have your team member sign in once on the{' '}
          <Link to="/account" className="underline font-medium text-[#111111]">Account Portal</Link>{' '}
          using Google Sign-In or Email/Password. Their profile will appear below, where the <strong>Owner</strong> can promote their role to{' '}
          <code className="font-mono">STAFF</code> or <code className="font-mono">ADMIN</code> without sharing passwords.
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-[#111111]/10 p-10 text-center text-xs text-[#252525]/60">Loading records...</div>
      ) : tab === 'logs' ? (
        <div className="bg-white border border-[#111111]/10 overflow-x-auto">
          {logs.length === 0 ? (
            <p className="p-8 text-center text-xs text-[#252525]/60">No activity logs recorded yet.</p>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F6F0] border-b border-[#111111]/10 text-[11px] uppercase text-[#252525]/65">
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Target & Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#111111]/8">
                {logs.slice(0, 80).map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-3 text-[11px] text-[#252525]/65 whitespace-nowrap">
                      {formatTimestampDateTime(l.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#111111]">{l.actorEmail}</p>
                      <p className="text-[11px] text-[#B08D26]">{l.actorRole}</p>
                    </td>
                    <td className="px-4 py-3 font-medium text-[#111111]">{l.action}</td>
                    <td className="px-4 py-3 text-[#252525]/75">
                      <span className="font-mono text-[11px]">{l.targetType}</span>
                      {l.details ? ` — ${l.details}` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : (
        <div className="bg-white border border-[#111111]/10 overflow-x-auto">
          {filteredUsers.length === 0 ? (
            <p className="p-8 text-center text-xs text-[#252525]/60">No accounts found.</p>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F6F0] border-b border-[#111111]/10 text-[11px] uppercase text-[#252525]/65">
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Contact</th>
                  {tab === 'customers' ? (
                    <th className="px-4 py-3 text-right">Engagement (Inq / Qt / Bk)</th>
                  ) : (
                    <>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Status</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#111111]/8">
                {filteredUsers.map((u) => {
                  const stats = customerStatsMap.get(u.email.toLowerCase()) || { inquiries: 0, quotations: 0, bookings: 0 };
                  return (
                    <tr key={u.id} className="hover:bg-[#F8F6F0]/60">
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-[#111111]">{u.displayName}</p>
                        <p className="text-[11px] text-[#252525]/60">{u.email}</p>
                      </td>
                      <td className="px-4 py-3.5 text-[#252525]/75">
                        <p>{u.phone || '—'}</p>
                        {u.address && <p className="text-[11px] text-[#252525]/55 truncate max-w-xs">{u.address}</p>}
                      </td>
                      {tab === 'customers' ? (
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#111111]">
                          {stats.inquiries} / {stats.quotations} / {stats.bookings}
                        </td>
                      ) : (
                        <>
                          <td className="px-4 py-3.5">
                            {isOwner && u.uid !== user?.uid ? (
                              <select
                                disabled={updatingUid === u.uid}
                                value={u.role}
                                onChange={(e) => void handleRoleChange(u, e.target.value as UserRole, u.isActive)}
                                className="px-2.5 py-1.5 border border-[#111111]/15 bg-white text-xs font-medium"
                              >
                                {(['CUSTOMER', 'STAFF', 'ADMIN', 'OWNER'] as UserRole[]).map((r) => (
                                  <option key={r} value={r}>
                                    {r}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className="inline-block px-2 py-0.5 bg-[#F8F6F0] border border-[#111111]/15 font-mono font-medium text-[#111111]">
                                {u.role}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            {isOwner && u.uid !== user?.uid ? (
                              <button
                                type="button"
                                disabled={updatingUid === u.uid}
                                onClick={() => void handleRoleChange(u, u.role, !u.isActive)}
                                className={`px-2.5 py-1 border text-[11px] font-medium ${
                                  u.isActive
                                    ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                                    : 'bg-red-50 text-red-900 border-red-200'
                                }`}
                              >
                                {u.isActive ? 'Active' : 'Suspended'}
                              </button>
                            ) : (
                              <span className="text-[11px] text-emerald-800 font-medium">
                                {u.isActive ? 'Active' : 'Suspended'}
                              </span>
                            )}
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}

// ==================== BUSINESS SETTINGS ====================

export function AdminSettingsPage() {
  const { user, role, isAdmin } = useAuth();
  const { settings, reloadShowroom } = useShowroom();
  const { notify } = useUiFeedback();

  const [form, setForm] = useState<BusinessSettings>(settings);
  const [valuesText, setValuesText] = useState((settings.aboutValues || []).join('\n'));
  const [slotsText, setSlotsText] = useState((settings.availableTimeSlots || []).join(', '));
  const [blockedText, setBlockedText] = useState((settings.blockedDates || []).join(', '));
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(settings);
    setValuesText((settings.aboutValues || []).join('\n'));
    setSlotsText((settings.availableTimeSlots || []).join(', '));
    setBlockedText((settings.blockedDates || []).join(', '));
  }, [settings]);

  if (!isAdmin) {
    return (
      <div className="bg-white border border-[#111111]/15 p-10 text-center space-y-3 max-w-lg mx-auto mt-8">
        <ShieldAlert className="w-8 h-8 text-red-700 mx-auto" />
        <h2 className="font-serif text-2xl text-[#111111]">Administrator Access Required</h2>
      </div>
    );
  }

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const res = await uploadImageToStorage({ file, folder: 'branding' });
      setForm((prev) => ({ ...prev, logoUrl: res.url }));
      notify('Logo uploaded. Click Save Settings to publish.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Logo upload failed.', 'error');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await saveBusinessSettings(
        {
          ...form,
          aboutValues: valuesText
            .split('\n')
            .map((v) => v.trim())
            .filter(Boolean),
          availableTimeSlots: slotsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          blockedDates: blockedText
            .split(',')
            .map((d) => d.trim())
            .filter(Boolean),
        },
        { uid: user.uid, email: user.email || '', role }
      );
      await reloadShowroom();
      notify('Business settings updated across the live showroom.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 text-xs">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-[#B08D26] font-medium">Configuration</p>
          <h1 className="font-serif text-3xl text-[#111111] mt-1">Business & Showroom Settings</h1>
          <p className="text-xs text-[#252525]/70 mt-1">
            All changes update the public digital showroom header, footer, PDF quotations, and booking scheduler immediately.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#111111] text-white font-medium hover:bg-[#252525] disabled:opacity-50 self-start sm:self-auto"
        >
          <Save className="w-4 h-4 text-[#D4AF37]" />
          {saving ? 'Saving...' : 'Save All Settings'}
        </button>
      </div>

      {/* Brand Identity */}
      <section className="bg-white border border-[#111111]/10 p-6 space-y-4">
        <h2 className="font-serif text-xl text-[#111111] pb-2 border-b border-[#111111]/10">Brand Identity & Logo</h2>
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="block font-medium text-[#111111] mb-1">Business Name *</label>
            <input
              type="text"
              required
              value={form.businessName}
              onChange={(e) => setForm({ ...form, businessName: e.target.value })}
              className="w-full px-3 py-2 border border-[#111111]/15"
            />
          </div>
          <div>
            <label className="block font-medium text-[#111111] mb-1">Tagline</label>
            <input
              type="text"
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className="w-full px-3 py-2 border border-[#111111]/15"
            />
          </div>
          <div>
            <label className="block font-medium text-[#111111] mb-1">Logo URL or Upload</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={form.logoUrl || ''}
                onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                placeholder="https://... or upload image"
                className="flex-1 px-3 py-2 border border-[#111111]/15"
              />
              <label className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#111111]/20 cursor-pointer hover:bg-[#F8F6F0]">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingLogo ? '...' : 'Upload'}</span>
                <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleLogoUpload(e)} />
              </label>
            </div>
          </div>
          {form.logoUrl && (
            <div className="flex items-center gap-3">
              <SafeImage src={form.logoUrl} alt="Logo preview" className="h-12 w-auto object-contain border border-[#111111]/10 p-1" aspectClass="h-12 w-24" />
              <span className="text-[11px] text-[#252525]/60">Current logo preview</span>
            </div>
          )}
        </div>
      </section>

      {/* Contact & Social */}
      <section className="bg-white border border-[#111111]/10 p-6 space-y-4">
        <h2 className="font-serif text-xl text-[#111111] pb-2 border-b border-[#111111]/10">Contact Details & Social Channels</h2>
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="block font-medium text-[#111111] mb-1">Primary Contact Number *</label>
            <input
              type="text"
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full px-3 py-2 border border-[#111111]/15"
            />
          </div>
          <div>
            <label className="block font-medium text-[#111111] mb-1">Business Email</label>
            <input
              type="email"
              value={form.email || ''}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3 py-2 border border-[#111111]/15"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block font-medium text-[#111111] mb-1">Showroom Address</label>
            <input
              type="text"
              value={form.address || ''}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3 py-2 border border-[#111111]/15"
            />
          </div>
          <div>
            <label className="block font-medium text-[#111111] mb-1">Operating Hours</label>
            <input
              type="text"
              value={form.operatingHours || ''}
              onChange={(e) => setForm({ ...form, operatingHours: e.target.value })}
              className="w-full px-3 py-2 border border-[#111111]/15"
            />
          </div>
          <div>
            <label className="block font-medium text-[#111111] mb-1">Facebook Page URL</label>
            <input
              type="url"
              value={form.facebookUrl || ''}
              onChange={(e) => setForm({ ...form, facebookUrl: e.target.value })}
              placeholder="https://facebook.com/..."
              className="w-full px-3 py-2 border border-[#111111]/15"
            />
          </div>
          <div>
            <label className="block font-medium text-[#111111] mb-1">Messenger Direct URL</label>
            <input
              type="url"
              value={form.messengerUrl || ''}
              onChange={(e) => setForm({ ...form, messengerUrl: e.target.value })}
              placeholder="https://m.me/..."
              className="w-full px-3 py-2 border border-[#111111]/15"
            />
          </div>
          <div>
            <label className="block font-medium text-[#111111] mb-1">Instagram URL</label>
            <input
              type="url"
              value={form.instagramUrl || ''}
              onChange={(e) => setForm({ ...form, instagramUrl: e.target.value })}
              placeholder="https://instagram.com/..."
              className="w-full px-3 py-2 border border-[#111111]/15"
            />
          </div>
        </div>
      </section>

      {/* Operations, Booking Slots & Banner */}
      <section className="bg-white border border-[#111111]/10 p-6 space-y-4">
        <h2 className="font-serif text-xl text-[#111111] pb-2 border-b border-[#111111]/10">Operations, Scheduling & Banners</h2>
        <div className="grid md:grid-cols-3 gap-4">
          <div>
            <label className="block font-medium text-[#111111] mb-1">Currency</label>
            <input
              type="text"
              value={form.currency}
              onChange={(e) => setForm({ ...form, currency: e.target.value })}
              className="w-full px-3 py-2 border border-[#111111]/15"
            />
          </div>
          <div>
            <label className="block font-medium text-[#111111] mb-1">Timezone</label>
            <input
              type="text"
              value={form.timezone}
              onChange={(e) => setForm({ ...form, timezone: e.target.value })}
              className="w-full px-3 py-2 border border-[#111111]/15"
            />
          </div>
          <div>
            <label className="block font-medium text-[#111111] mb-1">Default Quote Validity (Days)</label>
            <input
              type="number"
              min={1}
              max={90}
              value={form.quotationValidityDays ?? 14}
              onChange={(e) => setForm({ ...form, quotationValidityDays: Number(e.target.value) })}
              className="w-full px-3 py-2 border border-[#111111]/15 tabular-nums"
            />
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="block font-medium text-[#111111] mb-1">Consultation Time Slots (comma-separated)</label>
            <input
              type="text"
              value={slotsText}
              onChange={(e) => setSlotsText(e.target.value)}
              placeholder="09:00 AM, 10:30 AM, 01:00 PM, 02:30 PM, 04:00 PM"
              className="w-full px-3 py-2 border border-[#111111]/15"
            />
          </div>
          <div>
            <label className="block font-medium text-[#111111] mb-1">Blocked Holiday Dates (YYYY-MM-DD, comma-separated)</label>
            <input
              type="text"
              value={blockedText}
              onChange={(e) => setBlockedText(e.target.value)}
              placeholder="2026-12-25, 2027-01-01"
              className="w-full px-3 py-2 border border-[#111111]/15"
            />
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-4 pt-2">
          <label className="flex items-center gap-2 p-3 bg-[#F8F6F0] border border-[#111111]/10 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(form.requireLoginForRequests)}
              onChange={(e) => setForm({ ...form, requireLoginForRequests: e.target.checked })}
              className="accent-[#111111]"
            />
            <span>Require Sign-In for Quotations & Bookings</span>
          </label>
          <label className="flex items-center gap-2 p-3 bg-[#F8F6F0] border border-[#111111]/10 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(form.promoBannerEnabled)}
              onChange={(e) => setForm({ ...form, promoBannerEnabled: e.target.checked })}
              className="accent-[#111111]"
            />
            <span>Show Slim Top Promo Banner</span>
          </label>
          <label className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(form.maintenanceMode)}
              onChange={(e) => setForm({ ...form, maintenanceMode: e.target.checked })}
              className="accent-red-700"
            />
            <span className="text-red-900 font-medium">Enable Public Maintenance Mode</span>
          </label>
        </div>

        {form.promoBannerEnabled && (
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block font-medium text-[#111111] mb-1">Promo Banner Copy</label>
              <input
                type="text"
                value={form.promoBannerText || ''}
                onChange={(e) => setForm({ ...form, promoBannerText: e.target.value })}
                className="w-full px-3 py-2 border border-[#111111]/15"
              />
            </div>
            <div>
              <label className="block font-medium text-[#111111] mb-1">Promo Banner Link</label>
              <input
                type="text"
                value={form.promoBannerLink || ''}
                onChange={(e) => setForm({ ...form, promoBannerLink: e.target.value })}
                placeholder="/booking or /catalog"
                className="w-full px-3 py-2 border border-[#111111]/15"
              />
            </div>
          </div>
        )}
      </section>

      {/* About & SEO */}
      <section className="bg-white border border-[#111111]/10 p-6 space-y-4">
        <h2 className="font-serif text-xl text-[#111111] pb-2 border-b border-[#111111]/10">About Page & Search Engine Metadata</h2>
        <div>
          <label className="block font-medium text-[#111111] mb-1">About Us Introduction</label>
          <textarea
            rows={3}
            value={form.aboutIntro || ''}
            onChange={(e) => setForm({ ...form, aboutIntro: e.target.value })}
            className="w-full px-3 py-2 border border-[#111111]/15"
          />
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="block font-medium text-[#111111] mb-1">Mission Statement</label>
            <textarea
              rows={3}
              value={form.aboutMission || ''}
              onChange={(e) => setForm({ ...form, aboutMission: e.target.value })}
              className="w-full px-3 py-2 border border-[#111111]/15"
            />
          </div>
          <div>
            <label className="block font-medium text-[#111111] mb-1">Vision Statement</label>
            <textarea
              rows={3}
              value={form.aboutVision || ''}
              onChange={(e) => setForm({ ...form, aboutVision: e.target.value })}
              className="w-full px-3 py-2 border border-[#111111]/15"
            />
          </div>
        </div>
        <div>
          <label className="block font-medium text-[#111111] mb-1">Core Values (one per line)</label>
          <textarea
            rows={4}
            value={valuesText}
            onChange={(e) => setValuesText(e.target.value)}
            className="w-full px-3 py-2 border border-[#111111]/15"
          />
        </div>
        <div className="grid md:grid-cols-2 gap-4 pt-2 border-t border-[#111111]/10">
          <div>
            <label className="block font-medium text-[#111111] mb-1">SEO Page Title</label>
            <input
              type="text"
              value={form.seoTitle || ''}
              onChange={(e) => setForm({ ...form, seoTitle: e.target.value })}
              className="w-full px-3 py-2 border border-[#111111]/15"
            />
          </div>
          <div>
            <label className="block font-medium text-[#111111] mb-1">SEO Meta Description</label>
            <input
              type="text"
              value={form.seoDescription || ''}
              onChange={(e) => setForm({ ...form, seoDescription: e.target.value })}
              className="w-full px-3 py-2 border border-[#111111]/15"
            />
          </div>
        </div>
      </section>
    </form>
  );
}

// ==================== 9-STEP FIRST-TIME SETUP WIZARD ====================

const WIZARD_STEPS = [
  'Business Info',
  'Brand Logo',
  'Contact Details',
  'Social Channels',
  'Categories',
  'Initial Catalog',
  'Hours & Slots',
  'Owner Verification',
  'Complete Setup',
];

export function AdminSetupWizardPage() {
  const { user, profile, role, isAdmin } = useAuth();
  const { settings, categories, products, reloadShowroom } = useShowroom();
  const { notify } = useUiFeedback();
  const navigate = useNavigate();

  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<BusinessSettings>(settings);
  const [slotsInput, setSlotsInput] = useState((settings.availableTimeSlots || []).join(', '));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDraft(settings);
    setSlotsInput((settings.availableTimeSlots || []).join(', '));
  }, [settings]);

  if (!isAdmin) {
    return (
      <div className="bg-white border border-[#111111]/15 p-10 text-center space-y-3 max-w-lg mx-auto mt-8">
        <ShieldAlert className="w-8 h-8 text-red-700 mx-auto" />
        <h2 className="font-serif text-2xl text-[#111111]">Administrator Access Required</h2>
      </div>
    );
  }

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const res = await uploadImageToStorage({ file, folder: 'branding' });
      setDraft((prev) => ({ ...prev, logoUrl: res.url }));
      notify('Logo uploaded successfully.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Logo upload failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSeedDemo = async () => {
    if (!user) return;
    setBusy(true);
    try {
      await seedDemoData({ uid: user.uid, email: user.email || '', role });
      await reloadShowroom();
      notify('Loaded clearly-marked DEMO showroom catalog into Firestore.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to seed demo items.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteSetup = async () => {
    if (!user) return;
    setBusy(true);
    try {
      await saveBusinessSettings(
        {
          ...draft,
          availableTimeSlots: slotsInput
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          setupCompleted: true,
        },
        { uid: user.uid, email: user.email || '', role }
      );
      await reloadShowroom();
      notify("MJ Golden Home's Digital Showroom setup is complete!", 'success');
      navigate('/admin');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to finalize setup.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 text-xs">
      <div>
        <p className="text-xs tracking-[0.2em] uppercase text-[#B08D26] font-medium">First-Time Onboarding</p>
        <h1 className="font-serif text-3xl text-[#111111] mt-1">Showroom Setup Wizard</h1>
        <p className="text-xs text-[#252525]/70 mt-1">
          Step {step + 1} of {WIZARD_STEPS.length} — {WIZARD_STEPS[step]}
        </p>
      </div>

      {/* Step Progress Bar */}
      <div className="grid grid-cols-9 gap-1">
        {WIZARD_STEPS.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => setStep(idx)}
            title={`${idx + 1}. ${label}`}
            className={`h-2 transition-colors ${
              idx <= step ? 'bg-[#D4AF37]' : 'bg-[#111111]/15'
            }`}
          />
        ))}
      </div>

      {/* Step Card */}
      <div className="bg-white border border-[#111111]/10 p-6 sm:p-8 space-y-5">
        {step === 0 && (
          <div className="space-y-4">
            <h2 className="font-serif text-2xl text-[#111111]">1. Confirm Business Information</h2>
            <div>
              <label className="block font-medium text-[#111111] mb-1">Business Name</label>
              <input
                type="text"
                value={draft.businessName}
                onChange={(e) => setDraft({ ...draft, businessName: e.target.value })}
                className="w-full px-3 py-2 border border-[#111111]/15"
              />
            </div>
            <div>
              <label className="block font-medium text-[#111111] mb-1">Brand Tagline</label>
              <input
                type="text"
                value={draft.tagline}
                onChange={(e) => setDraft({ ...draft, tagline: e.target.value })}
                className="w-full px-3 py-2 border border-[#111111]/15"
              />
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <h2 className="font-serif text-2xl text-[#111111]">2. Brand Logo (Optional)</h2>
            <p className="text-[#252525]/75">
              Upload your logo image or leave blank to use the clean editorial serif wordmark.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={draft.logoUrl || ''}
                onChange={(e) => setDraft({ ...draft, logoUrl: e.target.value })}
                placeholder="Paste image URL or upload"
                className="flex-1 px-3 py-2 border border-[#111111]/15"
              />
              <label className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#111111]/20 cursor-pointer hover:bg-[#F8F6F0]">
                <Upload className="w-3.5 h-3.5" />
                <span>{busy ? 'Uploading...' : 'Upload'}</span>
                <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleUploadLogo(e)} />
              </label>
            </div>
            {draft.logoUrl && (
              <SafeImage src={draft.logoUrl} alt="Logo" className="h-14 w-auto object-contain border border-[#111111]/10 p-1" aspectClass="h-14 w-32" />
            )}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="font-serif text-2xl text-[#111111]">3. Showroom Contact Details</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-medium text-[#111111] mb-1">Contact Phone</label>
                <input
                  type="text"
                  value={draft.phone}
                  onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                  className="w-full px-3 py-2 border border-[#111111]/15"
                />
              </div>
              <div>
                <label className="block font-medium text-[#111111] mb-1">Business Email</label>
                <input
                  type="email"
                  value={draft.email || ''}
                  onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                  className="w-full px-3 py-2 border border-[#111111]/15"
                />
              </div>
            </div>
            <div>
              <label className="block font-medium text-[#111111] mb-1">Showroom Location / Address</label>
              <input
                type="text"
                value={draft.address || ''}
                onChange={(e) => setDraft({ ...draft, address: e.target.value })}
                className="w-full px-3 py-2 border border-[#111111]/15"
              />
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="font-serif text-2xl text-[#111111]">4. Social Media & Messenger Links</h2>
            <div>
              <label className="block font-medium text-[#111111] mb-1">Facebook Page URL</label>
              <input
                type="url"
                value={draft.facebookUrl || ''}
                onChange={(e) => setDraft({ ...draft, facebookUrl: e.target.value })}
                placeholder="https://facebook.com/mjgoldenhome"
                className="w-full px-3 py-2 border border-[#111111]/15"
              />
            </div>
            <div>
              <label className="block font-medium text-[#111111] mb-1">Facebook Messenger Link</label>
              <input
                type="url"
                value={draft.messengerUrl || ''}
                onChange={(e) => setDraft({ ...draft, messengerUrl: e.target.value })}
                placeholder="https://m.me/mjgoldenhome"
                className="w-full px-3 py-2 border border-[#111111]/15"
              />
            </div>
            <div>
              <label className="block font-medium text-[#111111] mb-1">Instagram URL (Optional)</label>
              <input
                type="url"
                value={draft.instagramUrl || ''}
                onChange={(e) => setDraft({ ...draft, instagramUrl: e.target.value })}
                className="w-full px-3 py-2 border border-[#111111]/15"
              />
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <h2 className="font-serif text-2xl text-[#111111]">5. Product Categories</h2>
            <p className="text-[#252525]/75">
              Currently active categories: <strong>{categories.length}</strong> (Living Room, Bedroom, Dining Room, Kitchen Cabinets, Wardrobes, Office, Lighting, Custom Furniture, etc.).
            </p>
            <div className="flex flex-wrap gap-2">
              {categories.map((c) => (
                <span key={c.id} className="px-3 py-1 bg-[#F8F6F0] border border-[#111111]/10 text-[#111111]">
                  {c.name}
                </span>
              ))}
            </div>
            <Link to="/admin/products" className="inline-block underline font-medium text-[#111111]">
              Open Category & Product Manager →
            </Link>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <h2 className="font-serif text-2xl text-[#111111]">6. Initial Catalog & Sample Showroom Data</h2>
            <p className="text-[#252525]/75 leading-relaxed">
              You currently have <strong>{products.length}</strong> published product(s) visible in the showroom. You can load clearly-marked <strong>DEMO</strong> furniture pieces, services, and portfolio items into Firestore to test workflows immediately, and clear them with one click later from Overview.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSeedDemo()}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#D4AF37] text-[#111111] font-semibold hover:bg-[#E6C875] disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" />
                {busy ? 'Loading Demo Records...' : 'Seed Marked Demo Catalog'}
              </button>
              <Link
                to="/admin/products"
                className="px-4 py-2.5 border border-[#111111]/20 text-[#111111] font-medium hover:bg-[#F8F6F0]"
              >
                Add Real Products Now
              </Link>
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-4">
            <h2 className="font-serif text-2xl text-[#111111]">7. Operating Hours & Consultation Time Slots</h2>
            <div>
              <label className="block font-medium text-[#111111] mb-1">Showroom Operating Hours</label>
              <input
                type="text"
                value={draft.operatingHours || ''}
                onChange={(e) => setDraft({ ...draft, operatingHours: e.target.value })}
                className="w-full px-3 py-2 border border-[#111111]/15"
              />
            </div>
            <div>
              <label className="block font-medium text-[#111111] mb-1">Available Consultation Slots (comma-separated)</label>
              <input
                type="text"
                value={slotsInput}
                onChange={(e) => setSlotsInput(e.target.value)}
                className="w-full px-3 py-2 border border-[#111111]/15"
              />
            </div>
          </div>
        )}

        {step === 7 && (
          <div className="space-y-4">
            <h2 className="font-serif text-2xl text-[#111111]">8. Owner Account Verification</h2>
            <div className="p-4 bg-[#F8F6F0] border border-[#D4AF37]/40 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold text-[#111111]">{profile?.displayName || user?.email}</p>
                <p className="text-[#252525]/75">Email: {user?.email} · Assigned Role: <strong>{role}</strong></p>
                <p className="text-[#252525]/65">
                  Authenticated via Firebase Auth with role-based Firestore rules enforcing server-side access control.
                </p>
              </div>
            </div>
          </div>
        )}

        {step === 8 && (
          <div className="space-y-4">
            <h2 className="font-serif text-2xl text-[#111111]">9. Ready to Launch</h2>
            <p className="text-[#252525]/80 leading-relaxed">
              Your business profile ({draft.businessName} · {draft.phone}), consultation slots, and security rules are configured. Click <strong>Complete Setup</strong> below to save your configuration and return to the Management Dashboard.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleCompleteSetup()}
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#111111] text-white font-medium hover:bg-[#252525] disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4 text-[#D4AF37]" />
              {busy ? 'Finalizing...' : 'Complete Setup & Go to Dashboard'}
            </button>
          </div>
        )}

        {/* Navigation Footer */}
        <div className="pt-4 border-t border-[#111111]/10 flex items-center justify-between">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="inline-flex items-center gap-1 px-4 py-2 border border-[#111111]/15 text-[#111111] disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" /> Previous
          </button>
          {step < WIZARD_STEPS.length - 1 && (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(WIZARD_STEPS.length - 1, s + 1))}
              className="inline-flex items-center gap-1 px-5 py-2 bg-[#111111] text-white font-medium hover:bg-[#252525]"
            >
              Next <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
