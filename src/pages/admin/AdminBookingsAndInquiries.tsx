import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CalendarClock,
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  Mail,
  MessageSquare,
  Phone,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useShowroom } from '../../context/ShowroomContext';
import { useUiFeedback } from '../../components/common/UiPrimitives';
import {
  fetchAllBookings,
  fetchAllInquiries,
  fetchAllUsers,
  updateBookingStatus,
  updateInquiryLead,
} from '../../services/firestoreService';
import type {
  Booking,
  BookingStatus,
  Inquiry,
  InquiryType,
  InteractionEntry,
  LeadStatus,
  UserRecord,
} from '../../types';
import {
  exportRowsToCsv,
  formatTimestampDateTime,
  sanitizeExternalUrl,
} from '../../utils/format';

// ==================== ADMIN CONSULTATION BOOKINGS ====================

const BOOKING_STATUSES: BookingStatus[] = [
  'Pending',
  'Confirmed',
  'Rescheduled',
  'Completed',
  'Cancelled',
  'Rejected',
];

function bookingStatusStyle(status: BookingStatus): string {
  switch (status) {
    case 'Pending':
      return 'bg-amber-50 text-amber-900 border-amber-200';
    case 'Confirmed':
    case 'Rescheduled':
      return 'bg-emerald-50 text-emerald-900 border-emerald-200';
    case 'Completed':
      return 'bg-[#F8F6F0] text-[#111111] border-[#D4AF37]/50';
    case 'Cancelled':
    case 'Rejected':
      return 'bg-red-50 text-red-900 border-red-200';
    default:
      return 'bg-neutral-100 text-neutral-800 border-neutral-200';
  }
}

export function AdminBookingsPage() {
  const { user, role } = useAuth();
  const { settings } = useShowroom();
  const { notify, confirm } = useUiFeedback();

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');

  // Reschedule / Detail modal
  const [activeBooking, setActiveBooking] = useState<Booking | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadBookings = async () => {
    setLoading(true);
    try {
      const list = await fetchAllBookings();
      setBookings(list);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load bookings.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBookings();
  }, []);

  const openRescheduleModal = (b: Booking) => {
    setActiveBooking(b);
    setRescheduleDate(b.rescheduledDate || b.preferredDate);
    setRescheduleTime(b.rescheduledTime || b.preferredTime);
    setInternalNotes(b.internalNotes || '');
  };

  const handleQuickStatus = async (b: Booking, nextStatus: BookingStatus) => {
    if (!user) return;
    if (nextStatus === 'Rejected' || nextStatus === 'Cancelled') {
      const ok = await confirm({
        title: `${nextStatus} Consultation ${b.referenceNumber}?`,
        message: `This will release any locked consultation slot and notify ${b.customerName} if they have an account.`,
        confirmLabel: nextStatus,
        destructive: true,
      });
      if (!ok) return;
    }

    setBusyId(b.id);
    try {
      await updateBookingStatus({
        booking: b,
        status: nextStatus,
        actor: { uid: user.uid, email: user.email || '', role },
      });
      notify(`Consultation ${b.referenceNumber} marked as ${nextStatus}.`, 'success');
      await loadBookings();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update consultation status.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBooking || !user) return;
    setBusyId(activeBooking.id);
    try {
      await updateBookingStatus({
        booking: activeBooking,
        status: 'Rescheduled',
        rescheduledDate: rescheduleDate,
        rescheduledTime: rescheduleTime,
        internalNotes,
        actor: { uid: user.uid, email: user.email || '', role },
      });
      notify(`Rescheduled ${activeBooking.referenceNumber} to ${rescheduleDate} at ${rescheduleTime}.`, 'success');
      setActiveBooking(null);
      await loadBookings();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to reschedule booking.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        b.referenceNumber.toLowerCase().includes(q) ||
        b.customerName.toLowerCase().includes(q) ||
        b.serviceName.toLowerCase().includes(q) ||
        b.preferredDate.includes(q)
      );
    });
  }, [bookings, search, statusFilter]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, Booking[]>();
    for (const b of filtered) {
      const dateKey = b.rescheduledDate || b.preferredDate;
      const list = map.get(dateKey) || [];
      list.push(b);
      map.set(dateKey, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);

  const timeSlots = settings.availableTimeSlots && settings.availableTimeSlots.length > 0
    ? settings.availableTimeSlots
    : ['09:00 AM', '10:30 AM', '01:00 PM', '02:30 PM', '04:00 PM'];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-[#B08D26] font-medium">Consultation Schedule</p>
          <h1 className="font-serif text-3xl text-[#111111] mt-1">Appointments & Site Visits</h1>
          <p className="text-xs text-[#252525]/70 mt-1">
            Confirming or rescheduling automatically locks the date/time slot to prevent double-booking.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="inline-flex border border-[#111111]/15 bg-white">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`px-3 py-2 text-xs font-medium ${viewMode === 'list' ? 'bg-[#111111] text-white' : 'text-[#252525]'}`}
            >
              Table View
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`px-3 py-2 text-xs font-medium ${viewMode === 'calendar' ? 'bg-[#111111] text-white' : 'text-[#252525]'}`}
            >
              Schedule View
            </button>
          </div>
          <button
            type="button"
            onClick={() => void loadBookings()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#111111]/15 bg-white text-xs font-medium text-[#111111] hover:bg-[#F8F6F0]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#111111]/10 p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#252525]/40 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by booking ref, client name, service, or YYYY-MM-DD..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-[#111111]/15 focus:outline-none focus:border-[#D4AF37]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-[#111111]/15 bg-white"
        >
          <option value="ALL">All Statuses ({bookings.length})</option>
          {BOOKING_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="bg-white border border-[#111111]/10 p-10 text-center text-xs text-[#252525]/60">
          Loading consultation bookings...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#111111]/10 p-10 text-center space-y-2">
          <Calendar className="w-8 h-8 text-[#252525]/30 mx-auto" />
          <p className="text-sm font-medium text-[#111111]">No consultation bookings found</p>
          <p className="text-xs text-[#252525]/60">New client appointments booked on the public scheduler appear here.</p>
        </div>
      ) : viewMode === 'calendar' ? (
        <div className="space-y-4">
          {groupedByDate.map(([dateKey, dayBookings]) => (
            <div key={dateKey} className="bg-white border border-[#111111]/10">
              <div className="px-5 py-3 bg-[#F8F6F0] border-b border-[#111111]/10 flex items-center justify-between">
                <h2 className="font-serif text-lg text-[#111111] tabular-nums">{dateKey}</h2>
                <span className="text-xs text-[#252525]/65">{dayBookings.length} appointment(s)</span>
              </div>
              <div className="divide-y divide-[#111111]/8">
                {dayBookings.map((b) => (
                  <div key={b.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-semibold text-[#111111]">
                          {b.rescheduledTime || b.preferredTime}
                        </span>
                        <span className="text-[#252525]/40">·</span>
                        <span className="font-medium text-[#111111]">{b.customerName}</span>
                        <span className={`px-2 py-0.5 border text-[11px] ${bookingStatusStyle(b.status)}`}>
                          {b.status}
                        </span>
                      </div>
                      <p className="text-[#252525]/75">
                        {b.serviceName} · <span className="font-mono">{b.referenceNumber}</span> · {b.customerPhone}
                      </p>
                      {b.requirements && <p className="text-[#252525]/60">{b.requirements}</p>}
                    </div>
                    <div className="flex flex-wrap gap-1.5 shrink-0">
                      {b.status === 'Pending' && (
                        <button
                          type="button"
                          disabled={busyId === b.id}
                          onClick={() => void handleQuickStatus(b, 'Confirmed')}
                          className="px-2.5 py-1.5 bg-[#111111] text-white text-[11px] font-medium hover:bg-[#252525]"
                        >
                          Approve
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openRescheduleModal(b)}
                        className="px-2.5 py-1.5 border border-[#111111]/15 text-[11px] text-[#111111] hover:bg-[#F8F6F0]"
                      >
                        Reschedule / Notes
                      </button>
                      {(b.status === 'Confirmed' || b.status === 'Rescheduled') && (
                        <button
                          type="button"
                          disabled={busyId === b.id}
                          onClick={() => void handleQuickStatus(b, 'Completed')}
                          className="px-2.5 py-1.5 bg-[#D4AF37] text-[#111111] text-[11px] font-semibold hover:bg-[#E6C875]"
                        >
                          Complete
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white border border-[#111111]/10 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F8F6F0] border-b border-[#111111]/10 text-[11px] uppercase tracking-wider text-[#252525]/70">
                <th className="px-4 py-3 font-semibold">Reference</th>
                <th className="px-4 py-3 font-semibold">Client</th>
                <th className="px-4 py-3 font-semibold">Service & Schedule</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#111111]/8">
              {filtered.map((b) => (
                <tr key={b.id} className="hover:bg-[#F8F6F0]/60">
                  <td className="px-4 py-3.5 align-top">
                    <p className="font-mono font-medium text-[#111111]">{b.referenceNumber}</p>
                    <p className="text-[11px] text-[#252525]/50 mt-0.5">{formatTimestampDateTime(b.createdAt)}</p>
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <p className="font-medium text-[#111111]">{b.customerName}</p>
                    <p className="text-[11px] text-[#252525]/65">{b.customerPhone}</p>
                    <p className="text-[11px] text-[#252525]/55">{b.customerEmail}</p>
                  </td>
                  <td className="px-4 py-3.5 align-top max-w-sm">
                    <p className="font-medium text-[#111111]">{b.serviceName}</p>
                    <p className="font-mono text-[11px] text-[#B08D26] mt-0.5">
                      {b.rescheduledDate || b.preferredDate} · {b.rescheduledTime || b.preferredTime}
                    </p>
                    {b.rescheduledDate && (
                      <p className="text-[11px] text-[#252525]/50">
                        Originally: {b.preferredDate} {b.preferredTime}
                      </p>
                    )}
                    {b.requirements && <p className="text-[11px] text-[#252525]/70 mt-1 line-clamp-2">{b.requirements}</p>}
                    {b.referenceImageUrls && b.referenceImageUrls.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {b.referenceImageUrls.map((raw, i) => {
                          const safe = sanitizeExternalUrl(raw);
                          if (!safe) return null;
                          return (
                            <a
                              key={i}
                              href={safe}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] underline text-[#111111]"
                            >
                              <ExternalLink className="w-3 h-3" /> Photo {i + 1}
                            </a>
                          );
                        })}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <span className={`inline-block px-2 py-0.5 border text-[11px] font-medium ${bookingStatusStyle(b.status)}`}>
                      {b.status}
                    </span>
                    {b.internalNotes && (
                      <p className="text-[11px] text-[#252525]/60 mt-1 max-w-[180px] line-clamp-2">
                        Note: {b.internalNotes}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3.5 align-top text-right">
                    <div className="inline-flex flex-wrap justify-end gap-1.5">
                      {b.status === 'Pending' && (
                        <>
                          <button
                            type="button"
                            disabled={busyId === b.id}
                            onClick={() => void handleQuickStatus(b, 'Confirmed')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#111111] text-white text-[11px] font-medium hover:bg-[#252525]"
                          >
                            <Check className="w-3 h-3 text-[#D4AF37]" /> Approve
                          </button>
                          <button
                            type="button"
                            disabled={busyId === b.id}
                            onClick={() => void handleQuickStatus(b, 'Rejected')}
                            className="px-2.5 py-1.5 border border-red-200 text-red-700 text-[11px] hover:bg-red-50"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {(b.status === 'Pending' || b.status === 'Confirmed' || b.status === 'Rescheduled') && (
                        <button
                          type="button"
                          onClick={() => openRescheduleModal(b)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#111111]/15 text-[#111111] text-[11px] hover:bg-[#F8F6F0]"
                        >
                          <CalendarClock className="w-3 h-3" /> Reschedule
                        </button>
                      )}
                      {(b.status === 'Confirmed' || b.status === 'Rescheduled') && (
                        <>
                          <button
                            type="button"
                            disabled={busyId === b.id}
                            onClick={() => void handleQuickStatus(b, 'Completed')}
                            className="px-2.5 py-1.5 bg-[#D4AF37] text-[#111111] text-[11px] font-semibold hover:bg-[#E6C875]"
                          >
                            Complete
                          </button>
                          <button
                            type="button"
                            disabled={busyId === b.id}
                            onClick={() => void handleQuickStatus(b, 'Cancelled')}
                            className="px-2.5 py-1.5 border border-red-200 text-red-700 text-[11px] hover:bg-red-50"
                          >
                            Cancel
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Reschedule Modal */}
      {activeBooking && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleRescheduleSubmit}
            className="bg-white border border-[#111111]/15 max-w-md w-full p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#B08D26] font-semibold">Reschedule Consultation</p>
                <h3 className="font-serif text-xl text-[#111111]">{activeBooking.referenceNumber}</h3>
              </div>
              <button type="button" onClick={() => setActiveBooking(null)} className="text-[#252525]/60">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-medium text-[#111111] mb-1">New Date</label>
              <input
                type="date"
                required
                value={rescheduleDate}
                onChange={(e) => setRescheduleDate(e.target.value)}
                className="w-full px-3 py-2 border border-[#111111]/15"
              />
            </div>
            <div>
              <label className="block font-medium text-[#111111] mb-1">New Time Slot</label>
              <select
                value={rescheduleTime}
                onChange={(e) => setRescheduleTime(e.target.value)}
                className="w-full px-3 py-2 border border-[#111111]/15 bg-white"
              >
                {timeSlots.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-[#111111] mb-1">Internal Staff Notes</label>
              <textarea
                rows={3}
                value={internalNotes}
                onChange={(e) => setInternalNotes(e.target.value)}
                placeholder="Reason for rescheduling, assigned designer, site address notes..."
                className="w-full px-3 py-2 border border-[#111111]/15"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActiveBooking(null)}
                className="px-4 py-2 border border-[#111111]/15 text-[#111111]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === activeBooking.id}
                className="px-5 py-2 bg-[#111111] text-white font-medium hover:bg-[#252525]"
              >
                Save New Schedule
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ==================== ADMIN INQUIRIES & LEAD CRM ====================

const LEAD_STATUSES: LeadStatus[] = [
  'New Lead',
  'Contacted',
  'Interested',
  'Quotation Sent',
  'Negotiating',
  'Converted',
  'Not Interested',
  'Closed',
];

const INQUIRY_TYPES: InquiryType[] = ['Product', 'Service', 'Quotation', 'Consultation', 'General'];

export function AdminInquiriesPage() {
  const { user, profile, role, isAdmin } = useAuth();
  const { notify } = useUiFeedback();

  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [staffUsers, setStaffUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [leadFilter, setLeadFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');

  // CRM Drawer / Modal state
  const [selected, setSelected] = useState<Inquiry | null>(null);
  const [leadStatus, setLeadStatus] = useState<LeadStatus>('New Lead');
  const [assignedStaffId, setAssignedStaffId] = useState<string>('');
  const [followUpDate, setFollowUpDate] = useState<string>('');
  const [internalNotes, setInternalNotes] = useState<string>('');
  const [newLogNote, setNewLogNote] = useState<string>('');
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [inqList, usersList] = await Promise.all([
        fetchAllInquiries(),
        isAdmin ? fetchAllUsers().catch(() => []) : Promise.resolve([]),
      ]);
      setInquiries(inqList);
      setStaffUsers(usersList.filter((u) => u.role === 'OWNER' || u.role === 'ADMIN' || u.role === 'STAFF'));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load inquiries.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [isAdmin]);

  const openLeadModal = (inq: Inquiry) => {
    setSelected(inq);
    setLeadStatus(inq.leadStatus);
    setAssignedStaffId(inq.assignedStaffId || '');
    setFollowUpDate(inq.followUpDate || '');
    setInternalNotes(inq.internalNotes || '');
    setNewLogNote('');
  };

  const handleSaveLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !user) return;
    setSaving(true);
    try {
      const assignedStaff = staffUsers.find((s) => s.uid === assignedStaffId);
      const history: InteractionEntry[] = [...(selected.interactionHistory || [])];
      if (newLogNote.trim()) {
        history.unshift({
          date: new Date().toLocaleString('en-PH', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          }),
          actor: profile?.displayName || user.email || 'Staff',
          note: newLogNote.trim(),
        });
      }

      await updateInquiryLead(
        selected.id,
        {
          leadStatus,
          assignedStaffId: assignedStaffId || null,
          assignedStaffName: assignedStaff?.displayName || selected.assignedStaffName || null,
          followUpDate: followUpDate || null,
          internalNotes,
          interactionHistory: history.slice(0, 40),
        },
        { uid: user.uid, email: user.email || '', role }
      );
      notify(`Lead ${selected.referenceNumber} updated.`, 'success');
      setSelected(null);
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save lead update.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inquiries.filter((inq) => {
      if (leadFilter !== 'ALL' && inq.leadStatus !== leadFilter) return false;
      if (typeFilter !== 'ALL' && inq.inquiryType !== typeFilter) return false;
      if (!q) return true;
      return (
        inq.referenceNumber.toLowerCase().includes(q) ||
        inq.customerName.toLowerCase().includes(q) ||
        inq.customerEmail.toLowerCase().includes(q) ||
        inq.customerPhone.toLowerCase().includes(q) ||
        (inq.relatedItemName || '').toLowerCase().includes(q) ||
        inq.message.toLowerCase().includes(q)
      );
    });
  }, [inquiries, search, leadFilter, typeFilter]);

  const handleExportCsv = () => {
    exportRowsToCsv(
      `mj-golden-home-leads-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Reference', 'Type', 'Lead Status', 'Customer Name', 'Phone', 'Email', 'Related Item', 'Follow-Up Date', 'Assigned Staff', 'Message'],
      filtered.map((i) => [
        i.referenceNumber,
        i.inquiryType,
        i.leadStatus,
        i.customerName,
        i.customerPhone,
        i.customerEmail,
        i.relatedItemName || '',
        i.followUpDate || '',
        i.assignedStaffName || '',
        i.message,
      ])
    );
    notify(`Exported ${filtered.length} lead record(s) to CSV.`, 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-[#B08D26] font-medium">Lead CRM</p>
          <h1 className="font-serif text-3xl text-[#111111] mt-1">Inquiries & Client Leads</h1>
          <p className="text-xs text-[#252525]/70 mt-1">
            Centralized pipeline capturing every product inquiry, quotation request, consultation booking, and contact message.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#111111]/15 bg-white text-xs font-medium text-[#111111] hover:bg-[#F8F6F0] disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#111111]/15 bg-white text-xs font-medium text-[#111111] hover:bg-[#F8F6F0]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#111111]/10 p-4 grid sm:grid-cols-4 gap-3">
        <div className="relative sm:col-span-2">
          <Search className="w-4 h-4 text-[#252525]/40 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reference, name, phone, email, or message..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-[#111111]/15 focus:outline-none focus:border-[#D4AF37]"
          />
        </div>
        <select
          value={leadFilter}
          onChange={(e) => setLeadFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-[#111111]/15 bg-white"
        >
          <option value="ALL">All Lead Statuses</option>
          {LEAD_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-[#111111]/15 bg-white"
        >
          <option value="ALL">All Inquiry Types</option>
          {INQUIRY_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#111111]/10 overflow-x-auto">
        {loading ? (
          <div className="p-10 text-center text-xs text-[#252525]/60">Loading inquiries...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <MessageSquare className="w-8 h-8 text-[#252525]/30 mx-auto" />
            <p className="text-sm font-medium text-[#111111]">No inquiries match this filter</p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F8F6F0] border-b border-[#111111]/10 text-[11px] uppercase tracking-wider text-[#252525]/70">
                <th className="px-4 py-3 font-semibold">Ref / Type</th>
                <th className="px-4 py-3 font-semibold">Lead Contact</th>
                <th className="px-4 py-3 font-semibold">Inquiry Summary</th>
                <th className="px-4 py-3 font-semibold">Pipeline Stage</th>
                <th className="px-4 py-3 font-semibold">Follow-Up</th>
                <th className="px-4 py-3 font-semibold text-right">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#111111]/8">
              {filtered.map((inq) => (
                <tr key={inq.id} className="hover:bg-[#F8F6F0]/60">
                  <td className="px-4 py-3.5 align-top">
                    <p className="font-mono font-medium text-[#111111]">{inq.referenceNumber}</p>
                    <p className="text-[11px] text-[#B08D26] font-medium mt-0.5">{inq.inquiryType}</p>
                    <p className="text-[11px] text-[#252525]/50 mt-0.5">{formatTimestampDateTime(inq.createdAt)}</p>
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <p className="font-medium text-[#111111]">{inq.customerName}</p>
                    <div className="flex flex-wrap gap-2 mt-1 text-[11px]">
                      <a href={`tel:${inq.customerPhone}`} className="inline-flex items-center gap-1 text-[#252525]/75 hover:text-[#111111]">
                        <Phone className="w-3 h-3" /> {inq.customerPhone}
                      </a>
                      <a href={`mailto:${inq.customerEmail}`} className="inline-flex items-center gap-1 text-[#252525]/75 hover:text-[#111111]">
                        <Mail className="w-3 h-3" /> Email
                      </a>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 align-top max-w-sm">
                    {inq.relatedItemName && (
                      <p className="font-medium text-[#111111] mb-0.5">{inq.relatedItemName}</p>
                    )}
                    <p className="text-[#252525]/75 line-clamp-2">{inq.message}</p>
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <span className="inline-block px-2 py-0.5 border border-[#111111]/15 bg-[#F8F6F0] text-[#111111] font-medium text-[11px]">
                      {inq.leadStatus}
                    </span>
                    {inq.assignedStaffName && (
                      <p className="text-[11px] text-[#252525]/60 mt-1">Owner: {inq.assignedStaffName}</p>
                    )}
                  </td>
                  <td className="px-4 py-3.5 align-top font-mono text-[11px] text-[#252525]/75">
                    {inq.followUpDate || '—'}
                  </td>
                  <td className="px-4 py-3.5 align-top text-right">
                    <button
                      type="button"
                      onClick={() => openLeadModal(inq)}
                      className="px-3 py-1.5 bg-[#111111] text-white text-[11px] font-medium hover:bg-[#252525]"
                    >
                      Open CRM
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Lead CRM Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveLead}
            className="bg-white border border-[#111111]/15 max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl text-xs"
          >
            <div className="px-6 py-4 bg-[#111111] text-white flex items-center justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#E6C875]">Lead CRM Record</p>
                <h3 className="font-serif text-xl">{selected.referenceNumber} — {selected.customerName}</h3>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="text-white/70 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              <div className="bg-[#F8F6F0] border border-[#111111]/10 p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-[#111111]">{selected.inquiryType} Inquiry {selected.relatedItemName ? `· ${selected.relatedItemName}` : ''}</p>
                  <div className="flex items-center gap-3">
                    <a href={`tel:${selected.customerPhone}`} className="inline-flex items-center gap-1 underline text-[#111111]">
                      <Phone className="w-3.5 h-3.5" /> {selected.customerPhone}
                    </a>
                    <a href={`mailto:${selected.customerEmail}`} className="inline-flex items-center gap-1 underline text-[#111111]">
                      <Mail className="w-3.5 h-3.5" /> {selected.customerEmail}
                    </a>
                  </div>
                </div>
                <p className="text-[#252525]/85 whitespace-pre-wrap leading-relaxed">{selected.message}</p>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-[#111111] mb-1">Lead Status</label>
                  <select
                    value={leadStatus}
                    onChange={(e) => setLeadStatus(e.target.value as LeadStatus)}
                    className="w-full px-3 py-2 border border-[#111111]/15 bg-white"
                  >
                    {LEAD_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#111111] mb-1">Follow-Up Date</label>
                  <input
                    type="date"
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                    className="w-full px-3 py-2 border border-[#111111]/15"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#111111] mb-1">Assigned Staff</label>
                  <select
                    value={assignedStaffId}
                    onChange={(e) => setAssignedStaffId(e.target.value)}
                    className="w-full px-3 py-2 border border-[#111111]/15 bg-white"
                  >
                    <option value="">Unassigned</option>
                    {staffUsers.map((s) => (
                      <option key={s.uid} value={s.uid}>
                        {s.displayName} ({s.role})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-[#111111] mb-1">Internal Summary Notes</label>
                <textarea
                  rows={3}
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  placeholder="Budget expectations, preferred wood finish, showroom visit summary..."
                  className="w-full px-3 py-2 border border-[#111111]/15"
                />
              </div>

              <div>
                <label className="block font-medium text-[#111111] mb-1">Add Interaction Log Entry</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newLogNote}
                    onChange={(e) => setNewLogNote(e.target.value)}
                    placeholder="e.g., Called client — confirmed showroom visit on Friday 2PM"
                    className="flex-1 px-3 py-2 border border-[#111111]/15"
                  />
                  <span className="inline-flex items-center px-2.5 text-[11px] text-[#252525]/60 border border-[#111111]/10 bg-[#F8F6F0]">
                    <Plus className="w-3 h-3 mr-1" /> Appends on save
                  </span>
                </div>
              </div>

              {selected.interactionHistory && selected.interactionHistory.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-[#111111]/10">
                  <p className="text-[11px] uppercase tracking-wider text-[#252525]/60 font-semibold">Interaction Timeline</p>
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {selected.interactionHistory.map((entry, idx) => (
                      <div key={idx} className="p-2.5 bg-[#F8F6F0] border border-[#111111]/10">
                        <div className="flex justify-between text-[11px] text-[#252525]/60 mb-0.5">
                          <span className="font-medium text-[#111111]">{entry.actor}</span>
                          <span>{entry.date}</span>
                        </div>
                        <p className="text-[#252525]/85">{entry.note}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-4 bg-[#F8F6F0] border-t border-[#111111]/10 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="px-4 py-2 border border-[#111111]/15 bg-white text-[#111111]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#111111] text-white font-medium hover:bg-[#252525] disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                {saving ? 'Saving...' : 'Save CRM Update'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
