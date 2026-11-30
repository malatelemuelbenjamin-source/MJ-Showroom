import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  Download,
  FolderKanban,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../../context/AuthContext';
import { useShowroom } from '../../context/ShowroomContext';
import { useUiFeedback } from '../../components/common/UiPrimitives';
import {
  adjustProductStock,
  createDirectProject,
  fetchAllProductsAdmin,
  fetchAllProjects,
  fetchAllQuotations,
  fetchAllUsers,
  fetchExpenses,
  fetchInventoryMovements,
  fetchPayments,
  recordExpense,
  recordPayment,
  updateProject,
} from '../../services/firestoreService';
import type {
  ExpenseRecord,
  InventoryMovement,
  PaymentMethod,
  PaymentRecord,
  Product,
  Project,
  ProjectMilestone,
  ProjectStatus,
  Quotation,
  UserRecord,
} from '../../types';
import {
  exportRowsToCsv,
  formatCurrency,
  formatTimestampDateTime,
} from '../../utils/format';

// ==================== ADMIN INVENTORY MANAGEMENT ====================

export function AdminInventoryPage() {
  const { user, profile, role } = useAuth();
  const { reloadShowroom } = useShowroom();
  const { notify } = useUiFeedback();

  const [products, setProducts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'low' | 'mto'>('all');

  // Stock Adjustment modal
  const [targetProduct, setTargetProduct] = useState<Product | null>(null);
  const [moveType, setMoveType] = useState<'restock' | 'sale' | 'adjustment'>('restock');
  const [qtyInput, setQtyInput] = useState<number>(1);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [prods, logs] = await Promise.all([fetchAllProductsAdmin(), fetchInventoryMovements()]);
      setProducts(prods);
      setMovements(logs);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load inventory.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const openAdjustModal = (p: Product) => {
    setTargetProduct(p);
    setMoveType('restock');
    setQtyInput(1);
    setReason('');
  };

  const handleStockAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetProduct || !user) return;
    const rawQty = Number(qtyInput);
    if (!Number.isFinite(rawQty) || rawQty === 0) {
      notify('Enter a non-zero quantity change.', 'error');
      return;
    }
    const signedDelta = moveType === 'sale' ? -Math.abs(rawQty) : moveType === 'restock' ? Math.abs(rawQty) : rawQty;

    setSaving(true);
    try {
      const newStock = await adjustProductStock({
        product: targetProduct,
        type: moveType,
        quantityChange: signedDelta,
        reason: reason.trim() || `${moveType} update`,
        actor: {
          uid: user.uid,
          email: user.email || '',
          name: profile?.displayName || user.email || 'Staff',
          role,
        },
      });
      notify(`Updated ${targetProduct.sku} stock to ${newStock} unit(s).`, 'success');
      setTargetProduct(null);
      await Promise.all([loadData(), reloadShowroom()]);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to adjust inventory.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const lowStockCount = useMemo(
    () =>
      products.filter(
        (p) => !p.isMadeToOrder && Number(p.stockQuantity ?? 0) <= Number(p.lowStockThreshold ?? 2)
      ).length,
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (filterMode === 'low' && (p.isMadeToOrder || Number(p.stockQuantity ?? 0) > Number(p.lowStockThreshold ?? 2))) {
        return false;
      }
      if (filterMode === 'mto' && !p.isMadeToOrder) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q)
      );
    });
  }, [products, search, filterMode]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-[#B08D26] font-medium">Stock Control</p>
          <h1 className="font-serif text-3xl text-[#111111] mt-1">Inventory & Stock Movements</h1>
          <p className="text-xs text-[#252525]/70 mt-1">
            Monitor showroom stock levels, track low-stock thresholds, and audit every restock or release.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#111111]/15 bg-white text-xs font-medium text-[#111111] hover:bg-[#F8F6F0] self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#111111]/10 p-4">
          <p className="text-[11px] uppercase tracking-wider text-[#252525]/60">Total SKUs</p>
          <p className="font-serif text-2xl text-[#111111] mt-1 tabular-nums">{products.length}</p>
        </div>
        <div className="bg-white border border-[#111111]/10 p-4">
          <p className="text-[11px] uppercase tracking-wider text-[#252525]/60">Stocked Pieces</p>
          <p className="font-serif text-2xl text-[#111111] mt-1 tabular-nums">
            {products.filter((p) => !p.isMadeToOrder).reduce((s, p) => s + Number(p.stockQuantity ?? 0), 0)}
          </p>
        </div>
        <div className="bg-white border border-amber-300/70 p-4">
          <p className="text-[11px] uppercase tracking-wider text-amber-800">Low / Out of Stock</p>
          <p className="font-serif text-2xl text-amber-900 mt-1 tabular-nums">{lowStockCount}</p>
        </div>
        <div className="bg-white border border-[#111111]/10 p-4">
          <p className="text-[11px] uppercase tracking-wider text-[#252525]/60">Made to Order SKUs</p>
          <p className="font-serif text-2xl text-[#111111] mt-1 tabular-nums">
            {products.filter((p) => p.isMadeToOrder).length}
          </p>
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
            placeholder="Search by SKU, product name, or category..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-[#111111]/15 focus:outline-none focus:border-[#D4AF37]"
          />
        </div>
        <div className="inline-flex border border-[#111111]/15 bg-white">
          {[
            { id: 'all', label: 'All Items' },
            { id: 'low', label: `Low Stock (${lowStockCount})` },
            { id: 'mto', label: 'Made to Order' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterMode(tab.id as 'all' | 'low' | 'mto')}
              className={`px-3 py-2 text-xs font-medium ${
                filterMode === tab.id ? 'bg-[#111111] text-white' : 'text-[#252525]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Products Stock Table */}
      <div className="bg-white border border-[#111111]/10 overflow-x-auto">
        {loading ? (
          <div className="p-10 text-center text-xs text-[#252525]/60">Loading inventory...</div>
        ) : filteredProducts.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Boxes className="w-8 h-8 text-[#252525]/30 mx-auto" />
            <p className="text-sm font-medium text-[#111111]">No inventory items found</p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F8F6F0] border-b border-[#111111]/10 text-[11px] uppercase tracking-wider text-[#252525]/70">
                <th className="px-4 py-3 font-semibold">SKU</th>
                <th className="px-4 py-3 font-semibold">Product</th>
                <th className="px-4 py-3 font-semibold">Availability</th>
                <th className="px-4 py-3 font-semibold text-right">Stock Qty</th>
                <th className="px-4 py-3 font-semibold text-right">Alert Threshold</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#111111]/8">
              {filteredProducts.map((p) => {
                const isLow = !p.isMadeToOrder && Number(p.stockQuantity ?? 0) <= Number(p.lowStockThreshold ?? 2);
                return (
                  <tr key={p.id} className={isLow ? 'bg-amber-50/40' : 'hover:bg-[#F8F6F0]/60'}>
                    <td className="px-4 py-3 font-mono font-medium text-[#111111]">{p.sku}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#111111]">{p.name}</p>
                      <p className="text-[11px] text-[#252525]/60">{p.categoryName}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 border text-[11px] font-medium ${
                          isLow
                            ? 'bg-amber-50 text-amber-900 border-amber-300'
                            : p.isMadeToOrder
                            ? 'bg-[#F8F6F0] text-[#111111] border-[#D4AF37]/50'
                            : 'bg-emerald-50 text-emerald-900 border-emerald-200'
                        }`}
                      >
                        {isLow && <AlertTriangle className="w-3 h-3" />}
                        {p.availabilityStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-[#111111]">
                      {p.isMadeToOrder ? 'Custom' : Number(p.stockQuantity ?? 0)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#252525]/70">
                      {p.isMadeToOrder ? '—' : Number(p.lowStockThreshold ?? 2)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {p.isMadeToOrder ? (
                        <span className="text-[11px] text-[#252525]/50">Made to Order</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openAdjustModal(p)}
                          className="px-3 py-1.5 bg-[#111111] text-white text-[11px] font-medium hover:bg-[#252525]"
                        >
                          Adjust Stock
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Stock Movement Audit History */}
      <div className="bg-white border border-[#111111]/10">
        <div className="px-5 py-3.5 bg-[#F8F6F0] border-b border-[#111111]/10 flex items-center justify-between">
          <h2 className="font-serif text-lg text-[#111111]">Stock Movement History</h2>
          <span className="text-xs text-[#252525]/60 tabular-nums">{movements.length} recorded movement(s)</span>
        </div>
        {movements.length === 0 ? (
          <p className="p-6 text-xs text-[#252525]/60 text-center">No stock movements logged yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#111111]/10 text-[11px] uppercase tracking-wider text-[#252525]/65">
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Product / SKU</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5 text-right">Change</th>
                  <th className="px-4 py-2.5 text-right">Resulting Stock</th>
                  <th className="px-4 py-2.5">Reason & Staff</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#111111]/8">
                {movements.slice(0, 40).map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-2.5 text-[11px] text-[#252525]/70">{formatTimestampDateTime(m.createdAt)}</td>
                    <td className="px-4 py-2.5">
                      <span className="font-medium text-[#111111]">{m.productName}</span>{' '}
                      <span className="font-mono text-[11px] text-[#252525]/55">({m.sku})</span>
                    </td>
                    <td className="px-4 py-2.5 capitalize">{m.type}</td>
                    <td
                      className={`px-4 py-2.5 text-right font-mono tabular-nums font-semibold ${
                        m.quantityChange >= 0 ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {m.quantityChange >= 0 ? `+${m.quantityChange}` : m.quantityChange}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {m.previousStock} → {m.newStock}
                    </td>
                    <td className="px-4 py-2.5 text-[#252525]/75">
                      {m.reason} <span className="text-[#252525]/50">· {m.performedByName || 'Staff'}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Adjust Modal */}
      {targetProduct && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleStockAdjust}
            className="bg-white border border-[#111111]/15 max-w-md w-full p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#B08D26] font-semibold">Inventory Adjustment</p>
                <h3 className="font-serif text-xl text-[#111111]">{targetProduct.name}</h3>
                <p className="text-[#252525]/60 font-mono">
                  SKU {targetProduct.sku} · Current Stock: {targetProduct.stockQuantity ?? 0}
                </p>
              </div>
              <button type="button" onClick={() => setTargetProduct(null)} className="text-[#252525]/60">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-medium text-[#111111] mb-1">Movement Type</label>
              <select
                value={moveType}
                onChange={(e) => setMoveType(e.target.value as 'restock' | 'sale' | 'adjustment')}
                className="w-full px-3 py-2 border border-[#111111]/15 bg-white"
              >
                <option value="restock">Restock (Add Units)</option>
                <option value="sale">Showroom Sale / Dispatch (Deduct Units)</option>
                <option value="adjustment">Audit Adjustment (+ or -)</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-[#111111] mb-1">
                Quantity {moveType === 'adjustment' ? '(use negative to reduce)' : ''}
              </label>
              <input
                type="number"
                required
                value={qtyInput}
                onChange={(e) => setQtyInput(Number(e.target.value))}
                className="w-full px-3 py-2 border border-[#111111]/15 tabular-nums"
              />
            </div>
            <div>
              <label className="block font-medium text-[#111111] mb-1">Reason / Reference</label>
              <input
                type="text"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g., Workshop delivery batch #14 or Client delivery PRJ-2026..."
                className="w-full px-3 py-2 border border-[#111111]/15"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setTargetProduct(null)} className="px-4 py-2 border border-[#111111]/15">
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 bg-[#111111] text-white font-medium hover:bg-[#252525]"
              >
                {saving ? 'Updating...' : 'Apply Stock Update'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ==================== ADMIN PROJECTS MANAGEMENT ====================

const PROJECT_STATUSES: ProjectStatus[] = [
  'Awaiting Start',
  'Planning',
  'In Progress',
  'On Hold',
  'Completed',
  'Cancelled',
];

export function AdminProjectsPage() {
  const { user, role, isAdmin } = useAuth();
  const { settings } = useShowroom();
  const { notify } = useUiFeedback();

  const [projects, setProjects] = useState<Project[]>([]);
  const [staffUsers, setStaffUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Create direct project modal
  const [showCreate, setShowCreate] = useState(false);
  const [newForm, setNewForm] = useState({
    projectName: '',
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    budget: 0,
    startDate: new Date().toISOString().slice(0, 10),
    targetCompletionDate: '',
    description: '',
  });

  // Edit project modal
  const [editing, setEditing] = useState<Project | null>(null);
  const [editStatus, setEditStatus] = useState<ProjectStatus>('Planning');
  const [editProgress, setEditProgress] = useState<number>(0);
  const [editShare, setEditShare] = useState<boolean>(true);
  const [editNotes, setEditNotes] = useState<string>('');
  const [editStaffId, setEditStaffId] = useState<string>('');
  const [editMilestones, setEditMilestones] = useState<ProjectMilestone[]>([]);
  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');
  const [newMilestoneDate, setNewMilestoneDate] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [prjList, users] = await Promise.all([
        fetchAllProjects(),
        isAdmin ? fetchAllUsers().catch(() => []) : Promise.resolve([]),
      ]);
      setProjects(prjList);
      setStaffUsers(users.filter((u) => u.role === 'OWNER' || u.role === 'ADMIN' || u.role === 'STAFF'));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load projects.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [isAdmin]);

  const openEdit = (p: Project) => {
    setEditing(p);
    setEditStatus(p.status);
    setEditProgress(p.progressPercentage);
    setEditShare(Boolean(p.shareUpdatesWithCustomer));
    setEditNotes(p.internalNotes || '');
    setEditStaffId(p.assignedStaffId || '');
    setEditMilestones((p.milestones || []).map((m) => ({ ...m })));
    setNewMilestoneTitle('');
    setNewMilestoneDate(p.targetCompletionDate || '');
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await createDirectProject(
        {
          projectName: newForm.projectName,
          customerName: newForm.customerName,
          customerEmail: newForm.customerEmail,
          customerPhone: newForm.customerPhone,
          budget: Number(newForm.budget || 0),
          startDate: newForm.startDate,
          targetCompletionDate: newForm.targetCompletionDate,
          description: newForm.description,
          status: 'Planning',
          progressPercentage: 0,
          milestones: [
            { title: 'Initial Site Measurement & Design Sign-off', dueDate: newForm.startDate, completed: false },
          ],
          shareUpdatesWithCustomer: true,
        },
        { uid: user.uid, email: user.email || '', role }
      );
      notify('New project created successfully.', 'success');
      setShowCreate(false);
      setNewForm({
        projectName: '',
        customerName: '',
        customerEmail: '',
        customerPhone: '',
        budget: 0,
        startDate: new Date().toISOString().slice(0, 10),
        targetCompletionDate: '',
        description: '',
      });
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create project.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !user) return;
    setSaving(true);
    try {
      const assigned = staffUsers.find((s) => s.uid === editStaffId);
      await updateProject(
        editing,
        {
          status: editStatus,
          progressPercentage: editProgress,
          milestones: editMilestones,
          internalNotes: editNotes,
          shareUpdatesWithCustomer: editShare,
          assignedStaffId: editStaffId || null,
          assignedStaffName: assigned?.displayName || editing.assignedStaffName || null,
        },
        { uid: user.uid, email: user.email || '', role }
      );
      notify(`Project ${editing.referenceNumber} updated.`, 'success');
      setEditing(null);
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update project.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const addMilestone = () => {
    if (!newMilestoneTitle.trim()) return;
    setEditMilestones((prev) => [
      ...prev,
      { title: newMilestoneTitle.trim(), dueDate: newMilestoneDate || '', completed: false },
    ]);
    setNewMilestoneTitle('');
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.referenceNumber.toLowerCase().includes(q) ||
        p.projectName.toLowerCase().includes(q) ||
        p.customerName.toLowerCase().includes(q)
      );
    });
  }, [projects, search, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-[#B08D26] font-medium">Execution & Fabrication</p>
          <h1 className="font-serif text-3xl text-[#111111] mt-1">Client Projects & Milestones</h1>
          <p className="text-xs text-[#252525]/70 mt-1">
            Track custom furniture builds and interior design projects from kickoff to client turnover.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#111111] text-white text-xs font-medium hover:bg-[#252525]"
          >
            <Plus className="w-3.5 h-3.5 text-[#D4AF37]" /> New Project
          </button>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#111111]/15 bg-white text-xs font-medium text-[#111111]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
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
            placeholder="Search by project reference, name, or client..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-[#111111]/15"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-[#111111]/15 bg-white"
        >
          <option value="ALL">All Statuses ({projects.length})</option>
          {PROJECT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="bg-white border border-[#111111]/10 p-10 text-center text-xs text-[#252525]/60">
          Loading projects...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#111111]/10 p-10 text-center space-y-2">
          <FolderKanban className="w-8 h-8 text-[#252525]/30 mx-auto" />
          <p className="text-sm font-medium text-[#111111]">No active projects yet</p>
          <p className="text-xs text-[#252525]/60">
            Convert an accepted quotation or create a direct project to start tracking milestones.
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {filtered.map((p) => (
            <div key={p.id} className="bg-white border border-[#111111]/10 p-5 flex flex-col justify-between gap-4 text-xs">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-[11px] text-[#B08D26] font-semibold">
                      {p.referenceNumber} {p.quotationRef ? `· From ${p.quotationRef}` : ''}
                    </p>
                    <h2 className="font-serif text-xl text-[#111111] mt-0.5">{p.projectName}</h2>
                    <p className="text-[#252525]/70 mt-0.5">
                      Client: <strong className="text-[#111111]">{p.customerName}</strong>
                      {p.assignedStaffName ? ` · Lead: ${p.assignedStaffName}` : ''}
                    </p>
                  </div>
                  <span className="px-2 py-0.5 border border-[#111111]/15 bg-[#F8F6F0] text-[#111111] font-medium shrink-0">
                    {p.status}
                  </span>
                </div>

                {/* Progress Bar */}
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-[#252525]/65">Completion Progress</span>
                    <span className="font-mono font-semibold text-[#111111] tabular-nums">{p.progressPercentage}%</span>
                  </div>
                  <div className="h-2 bg-[#F8F6F0] border border-[#111111]/10 overflow-hidden">
                    <div
                      className="h-full bg-[#D4AF37] transition-all"
                      style={{ width: `${Math.min(100, Math.max(0, p.progressPercentage))}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
                  <div>
                    <span className="block text-[#252525]/55">Budget</span>
                    <span className="font-mono font-medium text-[#111111] tabular-nums">
                      {formatCurrency(p.budget, settings.currency)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[#252525]/55">Start Date</span>
                    <span className="font-mono text-[#111111]">{p.startDate || '—'}</span>
                  </div>
                  <div>
                    <span className="block text-[#252525]/55">Target Date</span>
                    <span className="font-mono text-[#111111]">{p.targetCompletionDate || '—'}</span>
                  </div>
                </div>

                {p.milestones && p.milestones.length > 0 && (
                  <div className="pt-2 border-t border-[#111111]/10 space-y-1">
                    {p.milestones.slice(0, 4).map((m, idx) => (
                      <div key={idx} className="flex items-center justify-between text-[11px]">
                        <span className={m.completed ? 'line-through text-[#252525]/50' : 'text-[#111111]'}>
                          {m.completed ? '✓ ' : '○ '} {m.title}
                        </span>
                        <span className="font-mono text-[#252525]/50">{m.dueDate}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-[#111111]/10 flex items-center justify-between">
                <span className="text-[11px] text-[#252525]/60">
                  {p.shareUpdatesWithCustomer ? 'Shared on Customer Portal' : 'Internal Tracking Only'}
                </span>
                <button
                  type="button"
                  onClick={() => openEdit(p)}
                  className="px-3.5 py-1.5 bg-[#111111] text-white font-medium hover:bg-[#252525]"
                >
                  Update Progress
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Direct Project Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleCreateProject}
            className="bg-white border border-[#111111]/15 max-w-lg w-full p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#B08D26] font-semibold">Direct Project Entry</p>
                <h3 className="font-serif text-xl text-[#111111]">Create Client Project</h3>
              </div>
              <button type="button" onClick={() => setShowCreate(false)} className="text-[#252525]/60">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-medium text-[#111111] mb-1">Project Name *</label>
              <input
                type="text"
                required
                value={newForm.projectName}
                onChange={(e) => setNewForm({ ...newForm, projectName: e.target.value })}
                placeholder="e.g., Ayala Alabang Master Suite Cabinetry"
                className="w-full px-3 py-2 border border-[#111111]/15"
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-[#111111] mb-1">Client Name *</label>
                <input
                  type="text"
                  required
                  value={newForm.customerName}
                  onChange={(e) => setNewForm({ ...newForm, customerName: e.target.value })}
                  className="w-full px-3 py-2 border border-[#111111]/15"
                />
              </div>
              <div>
                <label className="block font-medium text-[#111111] mb-1">Estimated Budget (PHP)</label>
                <input
                  type="number"
                  min={0}
                  value={newForm.budget}
                  onChange={(e) => setNewForm({ ...newForm, budget: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-[#111111]/15 tabular-nums"
                />
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-[#111111] mb-1">Client Phone</label>
                <input
                  type="text"
                  value={newForm.customerPhone}
                  onChange={(e) => setNewForm({ ...newForm, customerPhone: e.target.value })}
                  className="w-full px-3 py-2 border border-[#111111]/15"
                />
              </div>
              <div>
                <label className="block font-medium text-[#111111] mb-1">Client Email</label>
                <input
                  type="email"
                  value={newForm.customerEmail}
                  onChange={(e) => setNewForm({ ...newForm, customerEmail: e.target.value })}
                  className="w-full px-3 py-2 border border-[#111111]/15"
                />
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-[#111111] mb-1">Start Date</label>
                <input
                  type="date"
                  value={newForm.startDate}
                  onChange={(e) => setNewForm({ ...newForm, startDate: e.target.value })}
                  className="w-full px-3 py-2 border border-[#111111]/15"
                />
              </div>
              <div>
                <label className="block font-medium text-[#111111] mb-1">Target Completion</label>
                <input
                  type="date"
                  value={newForm.targetCompletionDate}
                  onChange={(e) => setNewForm({ ...newForm, targetCompletionDate: e.target.value })}
                  className="w-full px-3 py-2 border border-[#111111]/15"
                />
              </div>
            </div>
            <div>
              <label className="block font-medium text-[#111111] mb-1">Scope Description</label>
              <textarea
                rows={3}
                value={newForm.description}
                onChange={(e) => setNewForm({ ...newForm, description: e.target.value })}
                className="w-full px-3 py-2 border border-[#111111]/15"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 border border-[#111111]/15">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-5 py-2 bg-[#111111] text-white font-medium">
                {saving ? 'Creating...' : 'Create Project'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Project Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveEdit}
            className="bg-white border border-[#111111]/15 max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl text-xs"
          >
            <div className="px-6 py-4 bg-[#111111] text-white flex items-center justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#E6C875]">{editing.referenceNumber}</p>
                <h3 className="font-serif text-xl">{editing.projectName}</h3>
              </div>
              <button type="button" onClick={() => setEditing(null)} className="text-white/70 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-5">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-medium text-[#111111] mb-1">Project Status</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as ProjectStatus)}
                    className="w-full px-3 py-2 border border-[#111111]/15 bg-white"
                  >
                    {PROJECT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#111111] mb-1">Assigned Staff Lead</label>
                  <select
                    value={editStaffId}
                    onChange={(e) => setEditStaffId(e.target.value)}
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
                <div className="flex justify-between mb-1">
                  <label className="font-medium text-[#111111]">Completion Progress</label>
                  <span className="font-mono font-semibold text-[#111111]">{editProgress}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={editProgress}
                  onChange={(e) => setEditProgress(Number(e.target.value))}
                  className="w-full accent-[#D4AF37]"
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editShare}
                  onChange={(e) => setEditShare(e.target.checked)}
                  className="accent-[#111111]"
                />
                <span className="text-[#111111]">Share progress updates & milestones on customer portal</span>
              </label>

              {/* Milestones */}
              <div className="space-y-2.5 pt-2 border-t border-[#111111]/10">
                <p className="font-medium text-[#111111]">Project Milestones</p>
                {editMilestones.map((m, idx) => (
                  <div key={idx} className="flex items-center gap-2 p-2 bg-[#F8F6F0] border border-[#111111]/10">
                    <input
                      type="checkbox"
                      checked={m.completed}
                      onChange={(e) =>
                        setEditMilestones((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, completed: e.target.checked } : item))
                        )
                      }
                      className="accent-[#111111]"
                    />
                    <span className={`flex-1 ${m.completed ? 'line-through text-[#252525]/50' : 'text-[#111111]'}`}>
                      {m.title}
                    </span>
                    <span className="font-mono text-[11px] text-[#252525]/60">{m.dueDate}</span>
                    <button
                      type="button"
                      onClick={() => setEditMilestones((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-red-700 p-1 hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={newMilestoneTitle}
                    onChange={(e) => setNewMilestoneTitle(e.target.value)}
                    placeholder="Add milestone title..."
                    className="flex-1 px-3 py-1.5 border border-[#111111]/15"
                  />
                  <input
                    type="date"
                    value={newMilestoneDate}
                    onChange={(e) => setNewMilestoneDate(e.target.value)}
                    className="px-3 py-1.5 border border-[#111111]/15"
                  />
                  <button
                    type="button"
                    onClick={addMilestone}
                    className="px-3 py-1.5 border border-[#111111] text-[#111111] font-medium hover:bg-[#F8F6F0]"
                  >
                    + Add
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-medium text-[#111111] mb-1">Internal Notes</label>
                <textarea
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-[#111111]/15"
                />
              </div>
            </div>

            <div className="px-6 py-4 bg-[#F8F6F0] border-t border-[#111111]/10 flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 border border-[#111111]/15 bg-white">
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#111111] text-white font-medium"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                {saving ? 'Saving...' : 'Save Updates'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ==================== ADMIN SALES & FINANCIAL RECORDS (OWNER & ADMIN ONLY) ====================

const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'Bank Transfer', 'GCash', 'Check', 'Other'];
const EXPENSE_CATEGORIES = ['Materials & Timber', 'Hardware & Finishes', 'Workshop Labor', 'Delivery & Logistics', 'Showroom Utilities', 'Subcontractor', 'Other'];

export function AdminFinancePage() {
  const { user, profile, role, isAdmin } = useAuth();
  const { settings } = useShowroom();
  const { notify } = useUiFeedback();

  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  // Record Payment Modal
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [payForm, setPayForm] = useState({
    customerName: '',
    amount: 0,
    paymentMethod: 'Bank Transfer' as PaymentMethod,
    paymentDate: new Date().toISOString().slice(0, 10),
    quotationId: '',
    projectId: '',
    notes: '',
  });

  // Record Expense Modal
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [expForm, setExpForm] = useState({
    category: 'Materials & Timber',
    description: '',
    amount: 0,
    expenseDate: new Date().toISOString().slice(0, 10),
    projectId: '',
  });
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [payList, expList, qtList, prjList] = await Promise.all([
        fetchPayments(),
        fetchExpenses(),
        fetchAllQuotations(),
        fetchAllProjects(),
      ]);
      setPayments(payList);
      setExpenses(expList);
      setQuotations(qtList);
      setProjects(prjList);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load financial records.', 'error');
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
        <h2 className="font-serif text-2xl text-[#111111]">Owner & Admin Access Only</h2>
        <p className="text-xs text-[#252525]/75">
          Financial payment receipts and expense records are strictly restricted to Owner and Admin accounts.
        </p>
      </div>
    );
  }

  const totalConfirmedPayments = payments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const totalExpenses = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const netCashflow = totalConfirmedPayments - totalExpenses;
  const acceptedQuotationsValue = quotations
    .filter((q) => q.status === 'Accepted' || q.status === 'Converted to Project')
    .reduce((sum, q) => sum + Number(q.totalAmount || 0), 0);

  const monthlyChartData = useMemo(() => {
    const map = new Map<string, { month: string; payments: number; expenses: number }>();
    for (const p of payments) {
      const key = (p.paymentDate || '').slice(0, 7) || 'Unknown';
      const entry = map.get(key) || { month: key, payments: 0, expenses: 0 };
      entry.payments += Number(p.amount || 0);
      map.set(key, entry);
    }
    for (const e of expenses) {
      const key = (e.expenseDate || '').slice(0, 7) || 'Unknown';
      const entry = map.get(key) || { month: key, payments: 0, expenses: 0 };
      entry.expenses += Number(e.amount || 0);
      map.set(key, entry);
    }
    return Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month));
  }, [payments, expenses]);

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (Number(payForm.amount) <= 0) {
      notify('Payment amount must be greater than zero.', 'error');
      return;
    }
    setSaving(true);
    try {
      await recordPayment(
        {
          customerName: payForm.customerName.trim(),
          amount: Number(payForm.amount),
          paymentMethod: payForm.paymentMethod,
          paymentDate: payForm.paymentDate,
          quotationId: payForm.quotationId || null,
          projectId: payForm.projectId || null,
          notes: payForm.notes.trim(),
        },
        { uid: user.uid, email: user.email || '', name: profile?.displayName || user.email || 'Admin', role }
      );
      notify('Verified payment receipt recorded.', 'success');
      setShowPaymentModal(false);
      setPayForm({
        customerName: '',
        amount: 0,
        paymentMethod: 'Bank Transfer',
        paymentDate: new Date().toISOString().slice(0, 10),
        quotationId: '',
        projectId: '',
        notes: '',
      });
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to record payment.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRecordExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (Number(expForm.amount) <= 0) {
      notify('Expense amount must be greater than zero.', 'error');
      return;
    }
    setSaving(true);
    try {
      const linkedProj = projects.find((p) => p.id === expForm.projectId);
      await recordExpense(
        {
          category: expForm.category,
          description: expForm.description.trim(),
          amount: Number(expForm.amount),
          expenseDate: expForm.expenseDate,
          projectId: expForm.projectId || null,
          projectName: linkedProj?.projectName || null,
        },
        { uid: user.uid, email: user.email || '', name: profile?.displayName || user.email || 'Admin', role }
      );
      notify('Business expense recorded.', 'success');
      setShowExpenseModal(false);
      setExpForm({
        category: 'Materials & Timber',
        description: '',
        amount: 0,
        expenseDate: new Date().toISOString().slice(0, 10),
        projectId: '',
      });
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to record expense.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExportFinanceCsv = () => {
    exportRowsToCsv(
      `mj-golden-home-payments-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Reference', 'Date', 'Customer', 'Method', 'Amount (PHP)', 'Notes', 'Recorded By'],
      payments.map((p) => [
        p.referenceNumber,
        p.paymentDate,
        p.customerName,
        p.paymentMethod,
        p.amount,
        p.notes || '',
        p.recordedByName || '',
      ])
    );
    notify('Payments ledger exported to CSV.', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-[#B08D26] font-medium">Owner & Admin Ledger</p>
          <h1 className="font-serif text-3xl text-[#111111] mt-1">Sales, Payments & Expenses</h1>
          <p className="text-xs text-[#252525]/70 mt-1">
            Quotation acceptance is tracked separately as committed pipeline—only verified receipts recorded below count as received revenue.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPaymentModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#111111] text-white text-xs font-medium hover:bg-[#252525]"
          >
            <Plus className="w-3.5 h-3.5 text-[#D4AF37]" /> Record Payment
          </button>
          <button
            type="button"
            onClick={() => setShowExpenseModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#111111] bg-white text-xs font-medium text-[#111111] hover:bg-[#F8F6F0]"
          >
            <Plus className="w-3.5 h-3.5" /> Record Expense
          </button>
          <button
            type="button"
            onClick={handleExportFinanceCsv}
            disabled={payments.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#111111]/15 bg-white text-xs font-medium text-[#111111] disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#111111]/10 p-5">
          <p className="text-[11px] uppercase tracking-wider text-[#252525]/60">Confirmed Payments Received</p>
          <p className="font-serif text-2xl text-emerald-800 mt-1 tabular-nums">
            {formatCurrency(totalConfirmedPayments, settings.currency)}
          </p>
          <p className="text-[11px] text-[#252525]/55 mt-1">{payments.length} verified receipt(s)</p>
        </div>
        <div className="bg-white border border-[#111111]/10 p-5">
          <p className="text-[11px] uppercase tracking-wider text-[#252525]/60">Recorded Expenses</p>
          <p className="font-serif text-2xl text-red-800 mt-1 tabular-nums">
            {formatCurrency(totalExpenses, settings.currency)}
          </p>
          <p className="text-[11px] text-[#252525]/55 mt-1">{expenses.length} expense entry(ies)</p>
        </div>
        <div className="bg-[#111111] text-white p-5">
          <p className="text-[11px] uppercase tracking-wider text-[#E6C875]">Net Recorded Cashflow</p>
          <p className="font-serif text-2xl text-white mt-1 tabular-nums">
            {formatCurrency(netCashflow, settings.currency)}
          </p>
          <p className="text-[11px] text-white/55 mt-1">Confirmed payments minus expenses</p>
        </div>
        <div className="bg-[#F8F6F0] border border-[#D4AF37]/40 p-5">
          <p className="text-[11px] uppercase tracking-wider text-[#252525]/70">Accepted Quotations Pipeline</p>
          <p className="font-serif text-2xl text-[#111111] mt-1 tabular-nums">
            {formatCurrency(acceptedQuotationsValue, settings.currency)}
          </p>
          <p className="text-[11px] text-[#252525]/60 mt-1">Approved scope (not automatic payment)</p>
        </div>
      </div>

      {/* Monthly Chart */}
      <div className="bg-white border border-[#111111]/10 p-5">
        <h2 className="font-serif text-lg text-[#111111] mb-4">Monthly Payments vs. Expenses (PHP)</h2>
        {monthlyChartData.length === 0 ? (
          <p className="py-10 text-center text-xs text-[#252525]/60">
            No recorded payments or expenses yet. Entries logged above will chart automatically.
          </p>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E2DA" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val) => formatCurrency(Number(val ?? 0), settings.currency)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="payments" name="Confirmed Payments" fill="#111111" />
                <Bar dataKey="expenses" name="Expenses" fill="#D4AF37" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Ledgers */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Payments Table */}
        <div className="bg-white border border-[#111111]/10 overflow-x-auto">
          <div className="px-5 py-3.5 bg-[#F8F6F0] border-b border-[#111111]/10 flex items-center justify-between">
            <h2 className="font-serif text-lg text-[#111111]">Verified Payments</h2>
            <Wallet className="w-4 h-4 text-[#B08D26]" />
          </div>
          {loading ? (
            <p className="p-6 text-xs text-center text-[#252525]/60">Loading...</p>
          ) : payments.length === 0 ? (
            <p className="p-6 text-xs text-center text-[#252525]/60">No payment receipts recorded yet.</p>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#111111]/10 text-[11px] uppercase text-[#252525]/65">
                  <th className="px-4 py-2.5">Ref / Date</th>
                  <th className="px-4 py-2.5">Client & Method</th>
                  <th className="px-4 py-2.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#111111]/8">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3">
                      <p className="font-mono font-medium text-[#111111]">{p.referenceNumber}</p>
                      <p className="text-[11px] text-[#252525]/55">{p.paymentDate}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#111111]">{p.customerName}</p>
                      <p className="text-[11px] text-[#252525]/60">
                        {p.paymentMethod}{p.notes ? ` · ${p.notes}` : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-emerald-800 tabular-nums">
                      {formatCurrency(p.amount, settings.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Expenses Table */}
        <div className="bg-white border border-[#111111]/10 overflow-x-auto">
          <div className="px-5 py-3.5 bg-[#F8F6F0] border-b border-[#111111]/10 flex items-center justify-between">
            <h2 className="font-serif text-lg text-[#111111]">Business & Project Expenses</h2>
            <span className="text-xs text-[#252525]/60">{expenses.length} item(s)</span>
          </div>
          {loading ? (
            <p className="p-6 text-xs text-center text-[#252525]/60">Loading...</p>
          ) : expenses.length === 0 ? (
            <p className="p-6 text-xs text-center text-[#252525]/60">No expenses recorded yet.</p>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#111111]/10 text-[11px] uppercase text-[#252525]/65">
                  <th className="px-4 py-2.5">Date / Category</th>
                  <th className="px-4 py-2.5">Description</th>
                  <th className="px-4 py-2.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#111111]/8">
                {expenses.map((e) => (
                  <tr key={e.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#111111]">{e.category}</p>
                      <p className="text-[11px] text-[#252525]/55">{e.expenseDate}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-[#111111]">{e.description}</p>
                      {e.projectName && <p className="text-[11px] text-[#B08D26]">Project: {e.projectName}</p>}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-red-800 tabular-nums">
                      {formatCurrency(e.amount, settings.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Record Payment Modal */}
      {showPaymentModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleRecordPayment}
            className="bg-white border border-[#111111]/15 max-w-md w-full p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#B08D26] font-semibold">Verified Receipt</p>
                <h3 className="font-serif text-xl text-[#111111]">Record Client Payment</h3>
              </div>
              <button type="button" onClick={() => setShowPaymentModal(false)} className="text-[#252525]/60">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-medium text-[#111111] mb-1">Client Name *</label>
              <input
                type="text"
                required
                value={payForm.customerName}
                onChange={(e) => setPayForm({ ...payForm, customerName: e.target.value })}
                className="w-full px-3 py-2 border border-[#111111]/15"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-[#111111] mb-1">Amount (PHP) *</label>
                <input
                  type="number"
                  required
                  min={1}
                  step="0.01"
                  value={payForm.amount}
                  onChange={(e) => setPayForm({ ...payForm, amount: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-[#111111]/15 tabular-nums"
                />
              </div>
              <div>
                <label className="block font-medium text-[#111111] mb-1">Payment Date *</label>
                <input
                  type="date"
                  required
                  value={payForm.paymentDate}
                  onChange={(e) => setPayForm({ ...payForm, paymentDate: e.target.value })}
                  className="w-full px-3 py-2 border border-[#111111]/15"
                />
              </div>
            </div>
            <div>
              <label className="block font-medium text-[#111111] mb-1">Payment Method</label>
              <select
                value={payForm.paymentMethod}
                onChange={(e) => setPayForm({ ...payForm, paymentMethod: e.target.value as PaymentMethod })}
                className="w-full px-3 py-2 border border-[#111111]/15 bg-white"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-[#111111] mb-1">Link Quotation (Optional)</label>
                <select
                  value={payForm.quotationId}
                  onChange={(e) => {
                    const qt = quotations.find((q) => q.id === e.target.value);
                    setPayForm({
                      ...payForm,
                      quotationId: e.target.value,
                      customerName: payForm.customerName || qt?.customerName || '',
                    });
                  }}
                  className="w-full px-3 py-2 border border-[#111111]/15 bg-white"
                >
                  <option value="">None</option>
                  {quotations.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.referenceNumber} ({q.customerName})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-[#111111] mb-1">Link Project (Optional)</label>
                <select
                  value={payForm.projectId}
                  onChange={(e) => {
                    const prj = projects.find((p) => p.id === e.target.value);
                    setPayForm({
                      ...payForm,
                      projectId: e.target.value,
                      customerName: payForm.customerName || prj?.customerName || '',
                    });
                  }}
                  className="w-full px-3 py-2 border border-[#111111]/15 bg-white"
                >
                  <option value="">None</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.referenceNumber} ({p.projectName})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block font-medium text-[#111111] mb-1">Receipt / Reference Notes</label>
              <input
                type="text"
                value={payForm.notes}
                onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
                placeholder="e.g., 50% Downpayment via BDO ref #98213"
                className="w-full px-3 py-2 border border-[#111111]/15"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowPaymentModal(false)} className="px-4 py-2 border border-[#111111]/15">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-5 py-2 bg-[#111111] text-white font-medium">
                {saving ? 'Recording...' : 'Save Payment'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Record Expense Modal */}
      {showExpenseModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleRecordExpense}
            className="bg-white border border-[#111111]/15 max-w-md w-full p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#B08D26] font-semibold">Expense Ledger</p>
                <h3 className="font-serif text-xl text-[#111111]">Record Business Expense</h3>
              </div>
              <button type="button" onClick={() => setShowExpenseModal(false)} className="text-[#252525]/60">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-medium text-[#111111] mb-1">Category</label>
              <select
                value={expForm.category}
                onChange={(e) => setExpForm({ ...expForm, category: e.target.value })}
                className="w-full px-3 py-2 border border-[#111111]/15 bg-white"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-[#111111] mb-1">Description *</label>
              <input
                type="text"
                required
                value={expForm.description}
                onChange={(e) => setExpForm({ ...expForm, description: e.target.value })}
                placeholder="e.g., Kiln-dried mahogany timber batch"
                className="w-full px-3 py-2 border border-[#111111]/15"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-[#111111] mb-1">Amount (PHP) *</label>
                <input
                  type="number"
                  required
                  min={1}
                  step="0.01"
                  value={expForm.amount}
                  onChange={(e) => setExpForm({ ...expForm, amount: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-[#111111]/15 tabular-nums"
                />
              </div>
              <div>
                <label className="block font-medium text-[#111111] mb-1">Expense Date *</label>
                <input
                  type="date"
                  required
                  value={expForm.expenseDate}
                  onChange={(e) => setExpForm({ ...expForm, expenseDate: e.target.value })}
                  className="w-full px-3 py-2 border border-[#111111]/15"
                />
              </div>
            </div>
            <div>
              <label className="block font-medium text-[#111111] mb-1">Assign to Project (Optional)</label>
              <select
                value={expForm.projectId}
                onChange={(e) => setExpForm({ ...expForm, projectId: e.target.value })}
                className="w-full px-3 py-2 border border-[#111111]/15 bg-white"
              >
                <option value="">General Business Expense</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.referenceNumber} — {p.projectName}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowExpenseModal(false)} className="px-4 py-2 border border-[#111111]/15">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-5 py-2 bg-[#111111] text-white font-medium">
                {saving ? 'Saving...' : 'Save Expense'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
