import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useShowroom } from '../../context/ShowroomContext';
import {
  deletePortfolioItem,
  deleteService,
  deleteTestimonial,
  fetchAllPortfolioAdmin,
  fetchAllServicesAdmin,
  fetchPublishedTestimonials,
  savePortfolioItem,
  saveService,
  saveTestimonial,
} from '../../services/firestoreService';
import { uploadImageToStorage } from '../../services/storageService';
import type {
  InteriorService,
  PortfolioItem,
  PortfolioStatus,
  PublicationStatus,
  ServiceAvailability,
  Testimonial,
} from '../../types';
import { formatCurrency, slugify } from '../../utils/format';
import { useUiFeedback } from '../../components/common/UiPrimitives';

const SERVICE_CATS = [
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

export function AdminServicesAndPortfolio() {
  const { user, role } = useAuth();
  const { settings, reloadShowroom } = useShowroom();
  const { notify, confirm } = useUiFeedback();

  const [tab, setTab] = useState<'services' | 'portfolio' | 'testimonials'>('services');
  const [services, setServices] = useState<InteriorService[]>([]);
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [saving, setSaving] = useState(false);

  // Service modal
  const [svcModal, setSvcModal] = useState(false);
  const [editSvcId, setEditSvcId] = useState<string | null>(null);
  const [svcForm, setSvcForm] = useState({
    name: '',
    category: SERVICE_CATS[0],
    description: '',
    coverImage: '',
    inclusionsText: '',
    startingPrice: '' as string,
    availabilityStatus: 'Available' as ServiceAvailability,
    featured: false,
    publicationStatus: 'published' as PublicationStatus,
  });

  // Portfolio modal
  const [portModal, setPortModal] = useState(false);
  const [editPortId, setEditPortId] = useState<string | null>(null);
  const [portForm, setPortForm] = useState({
    title: '',
    category: 'Living Room Interior Design',
    description: '',
    status: 'Completed' as PortfolioStatus,
    location: '',
    showLocation: false,
    completionDate: '',
    beforeImage: '',
    afterImage: '',
    featured: false,
    publicationStatus: 'published' as PublicationStatus,
  });

  // Testimonial modal
  const [testModal, setTestModal] = useState(false);
  const [editTestId, setEditTestId] = useState<string | null>(null);
  const [testForm, setTestForm] = useState({
    authorName: '',
    authorRole: '',
    projectTitle: '',
    quote: '',
    isDemo: false,
    published: true,
  });

  const loadAll = useCallback(async () => {
    const [s, p, t] = await Promise.all([
      fetchAllServicesAdmin().catch(() => []),
      fetchAllPortfolioAdmin().catch(() => []),
      fetchPublishedTestimonials().catch(() => []),
    ]);
    setServices(s);
    setPortfolio(p);
    setTestimonials(t);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleUploadField = async (
    file: File,
    folder: 'services' | 'portfolio',
    onUrl: (url: string) => void
  ) => {
    try {
      const res = await uploadImageToStorage({ file, folder });
      onUrl(res.url);
      notify('Image uploaded.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload failed.', 'error');
    }
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await saveService(
        {
          name: svcForm.name,
          slug: slugify(svcForm.name),
          category: svcForm.category,
          description: svcForm.description,
          coverImage: svcForm.coverImage,
          inclusions: svcForm.inclusionsText
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean),
          startingPrice: svcForm.startingPrice ? Number(svcForm.startingPrice) : null,
          availabilityStatus: svcForm.availabilityStatus,
          featured: svcForm.featured,
          publicationStatus: svcForm.publicationStatus,
          isDemo: false,
        },
        { uid: user.uid, email: user.email || '', role },
        editSvcId || undefined
      );
      setSvcModal(false);
      await Promise.all([loadAll(), reloadShowroom()]);
      notify('Service saved.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save service.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePortfolio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await savePortfolioItem(
        {
          title: portForm.title,
          category: portForm.category,
          description: portForm.description,
          status: portForm.status,
          location: portForm.location,
          showLocation: portForm.showLocation,
          completionDate: portForm.completionDate,
          beforeImage: portForm.beforeImage,
          afterImage: portForm.afterImage,
          galleryImages: [portForm.afterImage, portForm.beforeImage].filter(Boolean),
          featured: portForm.featured,
          publicationStatus: portForm.publicationStatus,
          isDemo: false,
        },
        { uid: user.uid, email: user.email || '', role },
        editPortId || undefined
      );
      setPortModal(false);
      await Promise.all([loadAll(), reloadShowroom()]);
      notify('Portfolio project saved.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save portfolio project.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTestimonial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await saveTestimonial(testForm, { uid: user.uid, email: user.email || '', role }, editTestId || undefined);
      setTestModal(false);
      await Promise.all([loadAll(), reloadShowroom()]);
      notify('Testimonial saved.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save testimonial.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-[#111111]">Services, Portfolio &amp; Testimonials</h1>
          <p className="text-xs text-[#252525]/65 mt-1">Manage published interior services, before/after showcases, and client reviews.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex border border-[#111111]/15 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setTab('services')}
              className={`px-3 py-1.5 text-xs font-medium ${tab === 'services' ? 'bg-[#111111] text-white' : ''}`}
            >
              Services ({services.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('portfolio')}
              className={`px-3 py-1.5 text-xs font-medium ${tab === 'portfolio' ? 'bg-[#111111] text-white' : ''}`}
            >
              Portfolio ({portfolio.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('testimonials')}
              className={`px-3 py-1.5 text-xs font-medium ${tab === 'testimonials' ? 'bg-[#111111] text-white' : ''}`}
            >
              Reviews ({testimonials.length})
            </button>
          </div>

          {tab === 'services' && (
            <button
              type="button"
              onClick={() => {
                setEditSvcId(null);
                setSvcForm({
                  name: '',
                  category: SERVICE_CATS[0],
                  description: '',
                  coverImage: '',
                  inclusionsText: '',
                  startingPrice: '',
                  availabilityStatus: 'Available',
                  featured: false,
                  publicationStatus: 'published',
                });
                setSvcModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#111111] text-white text-xs font-medium"
            >
              <Plus className="w-3.5 h-3.5" /> Add Service
            </button>
          )}
          {tab === 'portfolio' && (
            <button
              type="button"
              onClick={() => {
                setEditPortId(null);
                setPortForm({
                  title: '',
                  category: 'Living Room Interior Design',
                  description: '',
                  status: 'Completed',
                  location: '',
                  showLocation: false,
                  completionDate: '',
                  beforeImage: '',
                  afterImage: '',
                  featured: false,
                  publicationStatus: 'published',
                });
                setPortModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#111111] text-white text-xs font-medium"
            >
              <Plus className="w-3.5 h-3.5" /> Add Project Showcase
            </button>
          )}
          {tab === 'testimonials' && (
            <button
              type="button"
              onClick={() => {
                setEditTestId(null);
                setTestForm({ authorName: '', authorRole: '', projectTitle: '', quote: '', isDemo: false, published: true });
                setTestModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#111111] text-white text-xs font-medium"
            >
              <Plus className="w-3.5 h-3.5" /> Add Testimonial
            </button>
          )}
        </div>
      </div>

      {/* SERVICES LIST */}
      {tab === 'services' && (
        <div className="bg-white border border-[#111111]/10 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#111111]/10 bg-[#F8F6F0]/60 text-left text-[#252525]/60">
                <th className="py-3 px-4">Service Name</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4 text-right">Starting Price</th>
                <th className="py-3 px-4">Availability</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#111111]/8">
              {services.map((s) => (
                <tr key={s.id} className="hover:bg-[#F8F6F0]/40">
                  <td className="py-3 px-4 font-semibold text-[#111111]">{s.name}</td>
                  <td className="py-3 px-4">{s.category}</td>
                  <td className="py-3 px-4 text-right tabular-nums">
                    {s.startingPrice ? formatCurrency(s.startingPrice, settings.currency) : 'Custom Quote'}
                  </td>
                  <td className="py-3 px-4">{s.availabilityStatus}</td>
                  <td className="py-3 px-4 capitalize">{s.publicationStatus}</td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => {
                        setEditSvcId(s.id);
                        setSvcForm({
                          name: s.name,
                          category: s.category,
                          description: s.description,
                          coverImage: s.coverImage || '',
                          inclusionsText: (s.inclusions || []).join('\n'),
                          startingPrice: s.startingPrice ? String(s.startingPrice) : '',
                          availabilityStatus: s.availabilityStatus,
                          featured: s.featured,
                          publicationStatus: s.publicationStatus,
                        });
                        setSvcModal(true);
                      }}
                      className="p-1.5 hover:text-[#B08D26] mr-1"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!user) return;
                        const ok = await confirm({
                          title: `Delete "${s.name}"?`,
                          message: 'This removes the service from the showroom.',
                          confirmLabel: 'Delete',
                          destructive: true,
                        });
                        if (!ok) return;
                        await deleteService(s.id, { uid: user.uid, email: user.email || '', role });
                        await Promise.all([loadAll(), reloadShowroom()]);
                        notify('Service deleted.', 'success');
                      }}
                      className="p-1.5 text-red-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* PORTFOLIO LIST */}
      {tab === 'portfolio' && (
        <div className="bg-white border border-[#111111]/10 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#111111]/10 bg-[#F8F6F0]/60 text-left text-[#252525]/60">
                <th className="py-3 px-4">Project Title</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Stage</th>
                <th className="py-3 px-4">Completion</th>
                <th className="py-3 px-4">Visibility</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#111111]/8">
              {portfolio.map((p) => (
                <tr key={p.id} className="hover:bg-[#F8F6F0]/40">
                  <td className="py-3 px-4 font-semibold text-[#111111]">{p.title}</td>
                  <td className="py-3 px-4">{p.category}</td>
                  <td className="py-3 px-4">{p.status}</td>
                  <td className="py-3 px-4 tabular-nums">{p.completionDate || '—'}</td>
                  <td className="py-3 px-4 capitalize">{p.publicationStatus}</td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => {
                        setEditPortId(p.id);
                        setPortForm({
                          title: p.title,
                          category: p.category,
                          description: p.description,
                          status: p.status,
                          location: p.location || '',
                          showLocation: p.showLocation,
                          completionDate: p.completionDate || '',
                          beforeImage: p.beforeImage || '',
                          afterImage: p.afterImage || '',
                          featured: p.featured,
                          publicationStatus: p.publicationStatus,
                        });
                        setPortModal(true);
                      }}
                      className="p-1.5 hover:text-[#B08D26] mr-1"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!user) return;
                        const ok = await confirm({
                          title: `Delete "${p.title}"?`,
                          message: 'This permanently deletes the portfolio showcase.',
                          confirmLabel: 'Delete',
                          destructive: true,
                        });
                        if (!ok) return;
                        await deletePortfolioItem(p.id, { uid: user.uid, email: user.email || '', role });
                        await Promise.all([loadAll(), reloadShowroom()]);
                        notify('Portfolio item deleted.', 'success');
                      }}
                      className="p-1.5 text-red-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TESTIMONIALS LIST */}
      {tab === 'testimonials' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {testimonials.map((t) => (
            <div key={t.id} className="bg-white border border-[#111111]/10 p-5 flex flex-col justify-between gap-4">
              <div>
                <p className="text-xs text-[#B08D26] font-medium mb-1">
                  {t.isDemo ? 'DEMO Placeholder · ' : 'Verified Client · '}
                  {t.projectTitle || 'Showroom Review'}
                </p>
                <p className="text-sm text-[#252525] leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
                <p className="text-xs font-semibold text-[#111111] mt-3">{t.authorName}</p>
                {t.authorRole && <p className="text-[11px] text-[#252525]/60">{t.authorRole}</p>}
              </div>
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#111111]/10 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setEditTestId(t.id);
                    setTestForm({
                      authorName: t.authorName,
                      authorRole: t.authorRole || '',
                      projectTitle: t.projectTitle || '',
                      quote: t.quote,
                      isDemo: t.isDemo,
                      published: t.published,
                    });
                    setTestModal(true);
                  }}
                  className="underline"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!user) return;
                    await deleteTestimonial(t.id, { uid: user.uid, email: user.email || '', role });
                    await Promise.all([loadAll(), reloadShowroom()]);
                    notify('Testimonial deleted.', 'success');
                  }}
                  className="text-red-700 underline"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SERVICE MODAL */}
      {svcModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#111111]/15 max-w-xl w-full p-6 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#111111]/10 mb-4">
              <h2 className="font-serif text-xl">{editSvcId ? 'Edit Service' : 'Add Service'}</h2>
              <button type="button" onClick={() => setSvcModal(false)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSaveService} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium mb-1">Service Name *</label>
                <input type="text" required value={svcForm.name} onChange={(e) => setSvcForm({ ...svcForm, name: e.target.value })} className="w-full px-3 py-2 border border-[#111111]/20" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Category</label>
                  <select value={svcForm.category} onChange={(e) => setSvcForm({ ...svcForm, category: e.target.value })} className="w-full px-3 py-2 border border-[#111111]/20 bg-white">
                    {SERVICE_CATS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Starting Price (PHP, optional)</label>
                  <input type="number" min={0} value={svcForm.startingPrice} onChange={(e) => setSvcForm({ ...svcForm, startingPrice: e.target.value })} className="w-full px-3 py-2 border border-[#111111]/20" />
                </div>
              </div>
              <div>
                <label className="block font-medium mb-1">Description *</label>
                <textarea required rows={3} value={svcForm.description} onChange={(e) => setSvcForm({ ...svcForm, description: e.target.value })} className="w-full px-3 py-2 border border-[#111111]/20" />
              </div>
              <div>
                <label className="block font-medium mb-1">Service Inclusions (one per line)</label>
                <textarea rows={3} value={svcForm.inclusionsText} onChange={(e) => setSvcForm({ ...svcForm, inclusionsText: e.target.value })} className="w-full px-3 py-2 border border-[#111111]/20" />
              </div>
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <label className="block font-medium mb-1">Cover Image URL</label>
                  <input type="text" value={svcForm.coverImage} onChange={(e) => setSvcForm({ ...svcForm, coverImage: e.target.value })} className="w-full px-3 py-2 border border-[#111111]/20" />
                </div>
                <label className="px-3 py-2 border border-[#111111]/20 bg-[#F8F6F0] cursor-pointer inline-flex items-center gap-1">
                  <Upload className="w-3.5 h-3.5" /> Upload
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && void handleUploadField(e.target.files[0], 'services', (u) => setSvcForm((p) => ({ ...p, coverImage: u })))} />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select value={svcForm.availabilityStatus} onChange={(e) => setSvcForm({ ...svcForm, availabilityStatus: e.target.value as ServiceAvailability })} className="px-3 py-2 border border-[#111111]/20 bg-white">
                  <option value="Available">Available</option>
                  <option value="By Appointment">By Appointment</option>
                  <option value="Unavailable">Unavailable</option>
                </select>
                <select value={svcForm.publicationStatus} onChange={(e) => setSvcForm({ ...svcForm, publicationStatus: e.target.value as PublicationStatus })} className="px-3 py-2 border border-[#111111]/20 bg-white">
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" checked={svcForm.featured} onChange={(e) => setSvcForm({ ...svcForm, featured: e.target.checked })} />
                Feature on Homepage
              </label>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#111111]/10">
                <button type="button" onClick={() => setSvcModal(false)} className="px-4 py-2 border border-[#111111]/20">Cancel</button>
                <button type="submit" disabled={saving} className="px-5 py-2 bg-[#111111] text-white font-medium">{saving ? 'Saving...' : 'Save Service'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PORTFOLIO MODAL */}
      {portModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#111111]/15 max-w-xl w-full p-6 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#111111]/10 mb-4">
              <h2 className="font-serif text-xl">{editPortId ? 'Edit Portfolio Showcase' : 'Add Portfolio Showcase'}</h2>
              <button type="button" onClick={() => setPortModal(false)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSavePortfolio} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium mb-1">Project Title *</label>
                <input type="text" required value={portForm.title} onChange={(e) => setPortForm({ ...portForm, title: e.target.value })} className="w-full px-3 py-2 border border-[#111111]/20" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Category</label>
                  <select value={portForm.category} onChange={(e) => setPortForm({ ...portForm, category: e.target.value })} className="w-full px-3 py-2 border border-[#111111]/20 bg-white">
                    {SERVICE_CATS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Project Stage</label>
                  <select value={portForm.status} onChange={(e) => setPortForm({ ...portForm, status: e.target.value as PortfolioStatus })} className="w-full px-3 py-2 border border-[#111111]/20 bg-white">
                    <option value="Completed">Completed</option>
                    <option value="Ongoing">Ongoing</option>
                    <option value="Planning">Planning</option>
                    <option value="On Hold">On Hold</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-medium mb-1">Description *</label>
                <textarea required rows={3} value={portForm.description} onChange={(e) => setPortForm({ ...portForm, description: e.target.value })} className="w-full px-3 py-2 border border-[#111111]/20" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Completion Date (e.g., 2026-10)</label>
                  <input type="text" value={portForm.completionDate} onChange={(e) => setPortForm({ ...portForm, completionDate: e.target.value })} className="w-full px-3 py-2 border border-[#111111]/20" />
                </div>
                <div>
                  <label className="block font-medium mb-1">Location (only shown if authorized)</label>
                  <input type="text" value={portForm.location} onChange={(e) => setPortForm({ ...portForm, location: e.target.value })} className="w-full px-3 py-2 border border-[#111111]/20" />
                </div>
              </div>
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <label className="block font-medium mb-1">Before Image URL</label>
                  <input type="text" value={portForm.beforeImage} onChange={(e) => setPortForm({ ...portForm, beforeImage: e.target.value })} className="w-full px-3 py-2 border border-[#111111]/20" />
                </div>
                <label className="px-3 py-2 border border-[#111111]/20 bg-[#F8F6F0] cursor-pointer">
                  Upload
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && void handleUploadField(e.target.files[0], 'portfolio', (u) => setPortForm((p) => ({ ...p, beforeImage: u })))} />
                </label>
              </div>
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <label className="block font-medium mb-1">After / Cover Image URL</label>
                  <input type="text" value={portForm.afterImage} onChange={(e) => setPortForm({ ...portForm, afterImage: e.target.value })} className="w-full px-3 py-2 border border-[#111111]/20" />
                </div>
                <label className="px-3 py-2 border border-[#111111]/20 bg-[#F8F6F0] cursor-pointer">
                  Upload
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && void handleUploadField(e.target.files[0], 'portfolio', (u) => setPortForm((p) => ({ ...p, afterImage: u })))} />
                </label>
              </div>
              <div className="flex flex-wrap gap-4">
                <label className="inline-flex items-center gap-2">
                  <input type="checkbox" checked={portForm.showLocation} onChange={(e) => setPortForm({ ...portForm, showLocation: e.target.checked })} />
                  Authorize Public Location Display
                </label>
                <label className="inline-flex items-center gap-2">
                  <input type="checkbox" checked={portForm.featured} onChange={(e) => setPortForm({ ...portForm, featured: e.target.checked })} />
                  Feature on Homepage
                </label>
                <select value={portForm.publicationStatus} onChange={(e) => setPortForm({ ...portForm, publicationStatus: e.target.value as PublicationStatus })} className="px-2 py-1 border border-[#111111]/20 bg-white">
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#111111]/10">
                <button type="button" onClick={() => setPortModal(false)} className="px-4 py-2 border border-[#111111]/20">Cancel</button>
                <button type="submit" disabled={saving} className="px-5 py-2 bg-[#111111] text-white font-medium">{saving ? 'Saving...' : 'Save Showcase'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TESTIMONIAL MODAL */}
      {testModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white border border-[#111111]/15 max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#111111]/10 mb-4">
              <h2 className="font-serif text-xl">{editTestId ? 'Edit Testimonial' : 'Add Testimonial'}</h2>
              <button type="button" onClick={() => setTestModal(false)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSaveTestimonial} className="space-y-3 text-xs">
              <input type="text" required placeholder="Client Name *" value={testForm.authorName} onChange={(e) => setTestForm({ ...testForm, authorName: e.target.value })} className="w-full px-3 py-2 border border-[#111111]/20" />
              <input type="text" placeholder="Client Role / Context" value={testForm.authorRole} onChange={(e) => setTestForm({ ...testForm, authorRole: e.target.value })} className="w-full px-3 py-2 border border-[#111111]/20" />
              <input type="text" placeholder="Project Title" value={testForm.projectTitle} onChange={(e) => setTestForm({ ...testForm, projectTitle: e.target.value })} className="w-full px-3 py-2 border border-[#111111]/20" />
              <textarea required rows={3} placeholder="Client feedback quote *" value={testForm.quote} onChange={(e) => setTestForm({ ...testForm, quote: e.target.value })} className="w-full px-3 py-2 border border-[#111111]/20" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setTestModal(false)} className="px-4 py-2 border border-[#111111]/20">Cancel</button>
                <button type="submit" disabled={saving} className="px-5 py-2 bg-[#111111] text-white font-medium">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
