import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Calendar, CheckCircle2, Clock, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useShowroom } from '../../context/ShowroomContext';
import { fetchBookedSlots, submitBookingRequest } from '../../services/firestoreService';
import { uploadImageToStorage } from '../../services/storageService';
import type { BookedSlot } from '../../types';
import { useUiFeedback } from '../../components/common/UiPrimitives';

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function BookingPage() {
  const { services, settings } = useShowroom();
  const { user, profile } = useAuth();
  const { notify } = useUiFeedback();
  const [searchParams] = useSearchParams();

  const initialServiceId = searchParams.get('service') || '';
  const initialService = services.find((s) => s.id === initialServiceId);

  const [bookedSlots, setBookedSlots] = useState<BookedSlot[]>([]);
  const [form, setForm] = useState({
    serviceId: initialService?.id || '',
    serviceName: initialService?.name || 'Interior Design Consultation',
    preferredDate: '',
    preferredTime: '',
    customerName: profile?.displayName || '',
    customerEmail: profile?.email || user?.email || '',
    customerPhone: profile?.phone || '',
    requirements: '',
  });
  const [referenceUrls, setReferenceUrls] = useState<string[]>([]);
  const [uploadingPct, setUploadingPct] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [bookedRef, setBookedRef] = useState<string | null>(null);

  useEffect(() => {
    fetchBookedSlots()
      .then(setBookedSlots)
      .catch(() => setBookedSlots([]));
  }, []);

  const availableTimeSlots = settings.availableTimeSlots?.length
    ? settings.availableTimeSlots
    : ['09:00', '10:30', '13:00', '14:30', '16:00'];

  const blockedDates = settings.blockedDates || [];
  const isDateBlocked = Boolean(form.preferredDate && blockedDates.includes(form.preferredDate));

  const takenTimesForSelectedDate = useMemo(() => {
    if (!form.preferredDate) return new Set<string>();
    return new Set(
      bookedSlots.filter((s) => s.date === form.preferredDate && s.status === 'Confirmed').map((s) => s.time)
    );
  }, [bookedSlots, form.preferredDate]);

  if (settings.requireLoginForRequests && !user) {
    return (
      <div className="max-w-xl mx-auto px-6 py-20 text-center">
        <h1 className="font-serif text-3xl text-[#111111] mb-3">Sign In Required</h1>
        <p className="text-sm text-[#252525]/75 mb-6">
          Please sign in to schedule a consultation and track confirmation or rescheduling updates.
        </p>
        <Link to="/account" className="px-6 py-3 bg-[#111111] text-white text-sm font-medium">
          Sign In or Register
        </Link>
      </div>
    );
  }

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!user) {
      notify('Please sign in to upload private reference photos.', 'info');
      return;
    }
    setUploadingPct(10);
    try {
      const res = await uploadImageToStorage({
        file,
        folder: 'customer-references',
        userId: user.uid,
        onProgress: setUploadingPct,
      });
      setReferenceUrls((prev) => [...prev, res.url]);
      notify('Reference photo attached.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploadingPct(null);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.preferredDate || !form.preferredTime) {
      notify('Please select both a consultation date and an available time slot.', 'error');
      return;
    }
    if (form.preferredDate < getTodayIso()) {
      notify('Please select today or a future consultation date.', 'error');
      return;
    }
    if (isDateBlocked) {
      notify('The selected date is unavailable for consultations. Please pick another date.', 'error');
      return;
    }
    if (takenTimesForSelectedDate.has(form.preferredTime)) {
      notify('That time slot is already confirmed. Please pick another time.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitBookingRequest({
        customerId: user?.uid || null,
        customerName: form.customerName,
        customerEmail: form.customerEmail,
        customerPhone: form.customerPhone,
        serviceId: form.serviceId || null,
        serviceName: form.serviceName,
        preferredDate: form.preferredDate,
        preferredTime: form.preferredTime,
        requirements: form.requirements,
        referenceImageUrls: referenceUrls,
      });
      setBookedRef(res.referenceNumber);
      notify(`Consultation booking ${res.referenceNumber} submitted.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to submit booking.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white min-h-screen">
      <section className="bg-[#F8F6F0] border-b border-[#111111]/10 py-14">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <p className="text-xs tracking-[0.2em] uppercase text-[#B08D26] font-medium mb-2">Showroom &amp; Site Appointments</p>
          <h1 className="font-serif text-4xl sm:text-5xl text-[#111111] mb-3">Book a Design Consultation</h1>
          <p className="text-sm text-[#252525]/75 leading-relaxed">
            Reserve a dedicated session with MJ Golden Home&apos;s design specialists. Confirmed time slots are locked automatically to prevent scheduling conflicts.
          </p>
        </div>
      </section>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        {bookedRef ? (
          <div className="border border-[#D4AF37]/50 bg-[#F8F6F0] p-8 sm:p-10 space-y-5">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-7 h-7 text-[#B08D26]" />
              <div>
                <p className="text-xs uppercase tracking-widest text-[#B08D26] font-semibold">Appointment Requested</p>
                <h2 className="font-serif text-2xl sm:text-3xl text-[#111111]">Booking #{bookedRef}</h2>
              </div>
            </div>
            <p className="text-sm text-[#252525]/80 leading-relaxed">
              We have recorded your request for <strong>{form.serviceName}</strong> on{' '}
              <strong className="tabular-nums">{form.preferredDate}</strong> at{' '}
              <strong className="tabular-nums">{form.preferredTime}</strong>. Our administrator will confirm your slot shortly.
            </p>
            <div className="flex flex-wrap gap-3">
              {user && (
                <Link to="/account" className="px-5 py-2.5 bg-[#111111] text-white text-xs font-medium">
                  View My Bookings
                </Link>
              )}
              <button
                type="button"
                onClick={() => {
                  setBookedRef(null);
                  setForm((p) => ({ ...p, preferredTime: '', requirements: '' }));
                }}
                className="px-5 py-2.5 border border-[#111111]/25 text-xs font-medium hover:bg-white"
              >
                Book Another Appointment
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-8 border border-[#111111]/10 p-6 sm:p-10">
            <div className="space-y-4">
              <h2 className="font-serif text-xl text-[#111111] pb-2 border-b border-[#111111]/10">
                1. Choose Service &amp; Schedule
              </h2>
              <div>
                <label className="block text-xs font-medium text-[#252525] mb-1.5">Consultation Service *</label>
                <select
                  value={form.serviceId}
                  onChange={(e) => {
                    const svc = services.find((s) => s.id === e.target.value);
                    setForm({
                      ...form,
                      serviceId: e.target.value,
                      serviceName: svc?.name || 'Interior Design Consultation',
                    });
                  }}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20 bg-white"
                >
                  <option value="">General Interior Design Consultation</option>
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.availabilityStatus})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <label className="block text-xs font-medium text-[#252525] mb-1.5">
                    <Calendar className="w-3.5 h-3.5 inline mr-1.5 text-[#B08D26]" />
                    Preferred Date *
                  </label>
                  <input
                    type="date"
                    required
                    min={getTodayIso()}
                    value={form.preferredDate}
                    onChange={(e) => setForm({ ...form, preferredDate: e.target.value, preferredTime: '' })}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20 tabular-nums"
                  />
                  {isDateBlocked && (
                    <p className="text-xs text-red-700 mt-1.5">
                      This date is closed for consultations. Please select another day.
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#252525] mb-1.5">
                    <Clock className="w-3.5 h-3.5 inline mr-1.5 text-[#B08D26]" />
                    Available Time Slots *
                  </label>
                  {!form.preferredDate ? (
                    <p className="text-xs text-[#252525]/60 py-2.5">Select a preferred date first to inspect slot availability.</p>
                  ) : isDateBlocked ? (
                    <p className="text-xs text-red-700 py-2.5">No slots available on this date.</p>
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      {availableTimeSlots.map((slot) => {
                        const taken = takenTimesForSelectedDate.has(slot);
                        const selected = form.preferredTime === slot;
                        return (
                          <button
                            key={slot}
                            type="button"
                            disabled={taken}
                            onClick={() => setForm({ ...form, preferredTime: slot })}
                            className={`py-2.5 px-2 text-xs font-medium border tabular-nums transition-colors ${
                              taken
                                ? 'bg-neutral-100 text-neutral-400 border-neutral-200 line-through cursor-not-allowed'
                                : selected
                                ? 'bg-[#111111] text-white border-[#111111]'
                                : 'bg-white text-[#111111] border-[#111111]/20 hover:border-[#111111]'
                            }`}
                          >
                            {slot}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h2 className="font-serif text-xl text-[#111111] pb-2 border-b border-[#111111]/10">
                2. Contact Details &amp; Space Notes
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#252525] mb-1.5">Full Name *</label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={form.customerName}
                    onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20"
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
                    className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20"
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
                    className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#252525] mb-1.5">Project Requirements</label>
                <textarea
                  rows={4}
                  maxLength={2500}
                  value={form.requirements}
                  onChange={(e) => setForm({ ...form, requirements: e.target.value })}
                  placeholder="Share room dimensions, property type, target move-in date, or furniture pieces you want to discuss..."
                  className="w-full px-3.5 py-2.5 text-sm border border-[#111111]/20"
                />
              </div>

              <div className="bg-[#F8F6F0] border border-[#111111]/10 p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-[#111111]">Attach Room / Inspiration Photos (Optional)</p>
                  <p className="text-[11px] text-[#252525]/65">Sign in required for private attachment uploads.</p>
                </div>
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-[#111111]/20 text-xs font-medium cursor-pointer hover:bg-[#111111] hover:text-white shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingPct !== null ? `${uploadingPct}%` : 'Attach Photo'}
                  <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
                </label>
              </div>
              {referenceUrls.length > 0 && (
                <div className="flex flex-wrap gap-3">
                  {referenceUrls.map((url, idx) => (
                    <div key={idx} className="relative w-20 h-20 border border-[#111111]/15 overflow-hidden">
                      <img src={url} alt={`Room ref ${idx + 1}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setReferenceUrls((p) => p.filter((_, i) => i !== idx))}
                        className="absolute top-1 right-1 bg-black/75 text-white p-1"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-[#111111]/10">
              <button
                type="submit"
                disabled={submitting || isDateBlocked}
                className="px-7 py-3.5 bg-[#111111] text-white text-sm font-medium hover:bg-[#252525] disabled:opacity-50"
              >
                {submitting ? 'Submitting Booking...' : 'Request Consultation Slot'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
