import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Database, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useShowroom } from '../../context/ShowroomContext';
import {
  clearDemoData,
  fetchAllBookings,
  fetchAllInquiries,
  fetchAllProductsAdmin,
  fetchAllProjects,
  fetchAllQuotations,
  fetchAllServicesAdmin,
  fetchAllUsers,
  seedDemoData,
} from '../../services/firestoreService';
import type { Booking, Inquiry, InteriorService, Product, Project, Quotation, UserRecord } from '../../types';
import { getMonthKey } from '../../utils/format';
import { useUiFeedback } from '../../components/common/UiPrimitives';

const PIE_COLORS = ['#111111', '#D4AF37', '#78716C', '#B08D26', '#404040', '#A3A3A3'];

export function AdminOverviewPage() {
  const { user, role, isAdmin } = useAuth();
  const { settings, reloadShowroom } = useShowroom();
  const { notify, confirm } = useUiFeedback();

  const [products, setProducts] = useState<Product[]>([]);
  const [services, setServices] = useState<InteriorService[]>([]);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [prods, svcs, usrs, inqs, qts, bks, prjs] = await Promise.all([
        fetchAllProductsAdmin().catch(() => []),
        fetchAllServicesAdmin().catch(() => []),
        isAdmin ? fetchAllUsers().catch(() => []) : Promise.resolve([]),
        fetchAllInquiries().catch(() => []),
        fetchAllQuotations().catch(() => []),
        fetchAllBookings().catch(() => []),
        fetchAllProjects().catch(() => []),
      ]);
      setProducts(prods);
      setServices(svcs);
      setUsers(usrs);
      setInquiries(inqs);
      setQuotations(qts);
      setBookings(bks);
      setProjects(prjs);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSeedDemo = async () => {
    if (!user) return;
    setSeeding(true);
    try {
      await seedDemoData({ uid: user.uid, email: user.email || '', role });
      await Promise.all([loadAll(), reloadShowroom()]);
      notify('Demo catalog, services, portfolio, and testimonials saved to Firestore.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to seed demo data.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleClearDemo = async () => {
    if (!user) return;
    const ok = await confirm({
      title: 'Remove All Demo Records?',
      message: 'This will permanently delete all sample products, services, portfolio showcases, and testimonials marked as DEMO from Firestore. Your own real records will be preserved.',
      confirmLabel: 'Remove Demo Data',
      destructive: true,
    });
    if (!ok) return;
    setSeeding(true);
    try {
      const count = await clearDemoData({ uid: user.uid, email: user.email || '', role });
      await Promise.all([loadAll(), reloadShowroom()]);
      notify(`Removed ${count} demo record(s).`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to clear demo data.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  // Real database-driven KPI cards (all 10 required metrics)
  const kpis = [
    { label: 'Total Products', value: products.length, to: '/admin/products' },
    { label: 'Active Products', value: products.filter((p) => p.publicationStatus === 'published').length, to: '/admin/products' },
    { label: 'Total Services', value: services.length, to: '/admin/services' },
    { label: 'Total Customers', value: users.filter((u) => u.role === 'CUSTOMER').length, to: '/admin/customers' },
    { label: 'New Inquiries', value: inquiries.filter((i) => i.leadStatus === 'New Lead').length, to: '/admin/inquiries' },
    { label: 'Pending Quotations', value: quotations.filter((q) => ['Pending', 'Under Review', 'Preparing'].includes(q.status)).length, to: '/admin/quotations' },
    { label: 'Accepted Quotations', value: quotations.filter((q) => q.status === 'Accepted' || q.status === 'Converted to Project').length, to: '/admin/quotations' },
    { label: 'Pending Bookings', value: bookings.filter((b) => b.status === 'Pending').length, to: '/admin/bookings' },
    { label: 'Ongoing Projects', value: projects.filter((p) => ['Awaiting Start', 'Planning', 'In Progress'].includes(p.status)).length, to: '/admin/projects' },
    { label: 'Completed Projects', value: projects.filter((p) => p.status === 'Completed').length, to: '/admin/projects' },
  ];

  // Real monthly chart series built solely from Firestore timestamps
  const monthlyData = useMemo(() => {
    const months = new Map<string, { month: string; inquiries: number; quotations: number; confirmedBookings: number }>();
    const addMonth = (key: string) => {
      if (!key) return null;
      if (!months.has(key)) {
        months.set(key, { month: key, inquiries: 0, quotations: 0, confirmedBookings: 0 });
      }
      return months.get(key)!;
    };

    inquiries.forEach((i) => {
      const m = addMonth(getMonthKey(i.createdAt));
      if (m) m.inquiries += 1;
    });
    quotations.forEach((q) => {
      const m = addMonth(getMonthKey(q.createdAt));
      if (m) m.quotations += 1;
    });
    bookings
      .filter((b) => b.status === 'Confirmed' || b.status === 'Completed')
      .forEach((b) => {
        const m = addMonth(b.preferredDate.slice(0, 7) || getMonthKey(b.createdAt));
        if (m) m.confirmedBookings += 1;
      });

    return Array.from(months.values()).sort((a, b) => a.month.localeCompare(b.month));
  }, [inquiries, quotations, bookings]);

  const leadConversionData = useMemo(() => {
    const counts = new Map<string, number>();
    inquiries.forEach((i) => counts.set(i.leadStatus, (counts.get(i.leadStatus) || 0) + 1));
    return Array.from(counts.entries()).map(([name, value]) => ({ name, value }));
  }, [inquiries]);

  const topProducts = useMemo(
    () =>
      [...products]
        .sort((a, b) => (b.viewCount || 0) - (a.viewCount || 0))
        .slice(0, 5)
        .map((p) => ({ name: p.name.slice(0, 26), views: p.viewCount || 0 })),
    [products]
  );

  const topServices = useMemo(() => {
    const counts = new Map<string, number>();
    bookings.forEach((b) => counts.set(b.serviceName, (counts.get(b.serviceName) || 0) + 1));
    quotations
      .filter((q) => q.serviceName)
      .forEach((q) => counts.set(q.serviceName!, (counts.get(q.serviceName!) || 0) + 1));
    if (counts.size === 0) {
      return services
        .slice(0, 5)
        .map((s) => ({ name: s.name.slice(0, 26), requests: s.requestCount || 0 }));
    }
    return Array.from(counts.entries())
      .map(([name, requests]) => ({ name: name.slice(0, 26), requests }))
      .sort((a, b) => b.requests - a.requests)
      .slice(0, 5);
  }, [bookings, quotations, services]);

  const hasDemoItems = products.some((p) => p.isDemo) || services.some((s) => s.isDemo);

  return (
    <div className="space-y-8">
      {/* Header & Quick Setup Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-[#111111]">Operations Overview</h1>
          <p className="text-xs text-[#252525]/65 mt-1">
            Live metrics and analytics computed directly from Cloud Firestore records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadAll()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-[#111111]/15 text-xs font-medium hover:bg-[#F8F6F0]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          {isAdmin && products.length === 0 && (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedDemo()}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#111111] text-white text-xs font-medium hover:bg-[#252525] disabled:opacity-50"
            >
              <Database className="w-3.5 h-3.5 text-[#D4AF37]" />
              {seeding ? 'Seeding...' : 'Load Demo Showroom Data'}
            </button>
          )}
          {isAdmin && hasDemoItems && (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleClearDemo()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-red-700/30 text-red-700 bg-white text-xs font-medium hover:bg-red-50"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear Demo Data
            </button>
          )}
          {isAdmin && !settings.setupCompleted && (
            <Link
              to="/admin/setup"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#D4AF37] text-[#111111] text-xs font-semibold hover:bg-[#E6C875]"
            >
              <Sparkles className="w-3.5 h-3.5" /> Launch Setup Wizard
            </Link>
          )}
        </div>
      </div>

      {/* 10 Overview KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {kpis.map((kpi) => (
          <Link
            key={kpi.label}
            to={kpi.to}
            className="bg-white border border-[#111111]/10 p-4 hover:border-[#D4AF37] transition-colors"
          >
            <p className="text-[11px] font-medium text-[#252525]/65 mb-2">{kpi.label}</p>
            <p className="font-mono text-2xl font-semibold text-[#111111] tabular-nums">
              {loading ? '—' : kpi.value}
            </p>
          </Link>
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Monthly Activity Bar Chart */}
        <div className="lg:col-span-8 bg-white border border-[#111111]/10 p-6">
          <div className="mb-4">
            <h2 className="font-serif text-lg text-[#111111]">Monthly Inquiries, Quotations &amp; Confirmed Bookings</h2>
            <p className="text-xs text-[#252525]/60">Aggregated from actual recorded submissions</p>
          </div>
          {monthlyData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-[#252525]/55 bg-[#F8F6F0]/50">
              No inquiries, quotations, or bookings recorded yet. Submit a test inquiry from the showroom to see live charts populate.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E5" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="inquiries" name="Inquiries" fill="#111111" />
                  <Bar dataKey="quotations" name="Quotations" fill="#D4AF37" />
                  <Bar dataKey="confirmedBookings" name="Confirmed Bookings" fill="#78716C" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Lead Conversion Breakdown */}
        <div className="lg:col-span-4 bg-white border border-[#111111]/10 p-6">
          <div className="mb-4">
            <h2 className="font-serif text-lg text-[#111111]">Lead Status Breakdown</h2>
            <p className="text-xs text-[#252525]/60">Active CRM funnel distribution</p>
          </div>
          {leadConversionData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-[#252525]/55 bg-[#F8F6F0]/50">
              No lead records yet.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={leadConversionData} dataKey="value" nameKey="name" outerRadius={78} label>
                    {leadConversionData.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Most Viewed Products */}
        <div className="lg:col-span-6 bg-white border border-[#111111]/10 p-6">
          <h2 className="font-serif text-lg text-[#111111] mb-1">Most Viewed Products</h2>
          <p className="text-xs text-[#252525]/60 mb-4">Tracked on product detail visits</p>
          {topProducts.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-[#252525]/55 bg-[#F8F6F0]/50">
              Add or seed products to track view metrics.
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topProducts} layout="vertical" margin={{ left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E5" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="views" name="Views" fill="#111111" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Most Requested Services */}
        <div className="lg:col-span-6 bg-white border border-[#111111]/10 p-6">
          <h2 className="font-serif text-lg text-[#111111] mb-1">Most Requested Services</h2>
          <p className="text-xs text-[#252525]/60 mb-4">Based on bookings and service quotation requests</p>
          {topServices.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-[#252525]/55 bg-[#F8F6F0]/50">
              Add or seed services to view demand analytics.
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topServices} layout="vertical" margin={{ left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E5" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="requests" name="Requests" fill="#D4AF37" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
