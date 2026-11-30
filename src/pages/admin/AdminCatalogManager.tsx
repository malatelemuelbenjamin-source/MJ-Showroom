import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useShowroom } from '../../context/ShowroomContext';
import {
  deleteCategory,
  deleteProduct,
  fetchAllProductsAdmin,
  fetchCategories,
  saveCategory,
  saveProduct,
} from '../../services/firestoreService';
import { uploadImageToStorage } from '../../services/storageService';
import type { Product, ProductAvailability, ProductCategory, PublicationStatus } from '../../types';
import { formatCurrency, slugify } from '../../utils/format';
import { SafeImage, useUiFeedback } from '../../components/common/UiPrimitives';

const EMPTY_PRODUCT: Omit<Product, 'id' | 'createdAt' | 'updatedAt'> = {
  name: '',
  slug: '',
  sku: '',
  categoryId: '',
  categoryName: '',
  description: '',
  price: null,
  discountedPrice: null,
  hidePrice: false,
  stockQuantity: 1,
  isMadeToOrder: false,
  lowStockThreshold: 2,
  availabilityStatus: 'In Stock',
  dimensions: '',
  material: '',
  colorOptions: [],
  customizationOptions: '',
  images: [],
  featured: false,
  publicationStatus: 'published',
  viewCount: 0,
  isDemo: false,
};

export function AdminCatalogManager() {
  const { user, role } = useAuth();
  const { settings, reloadShowroom } = useShowroom();
  const { notify, confirm } = useUiFeedback();

  const [tab, setTab] = useState<'products' | 'categories'>('products');
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Product modal state
  const [editingProdId, setEditingProdId] = useState<string | null>(null);
  const [prodModalOpen, setProdModalOpen] = useState(false);
  const [prodForm, setProdForm] = useState(EMPTY_PRODUCT);
  const [colorInput, setColorInput] = useState('');
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [uploadingPct, setUploadingPct] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  // Category modal state
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catForm, setCatForm] = useState({
    name: '',
    description: '',
    imageUrl: '',
    displayOrder: 1,
    isActive: true,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [p, c] = await Promise.all([fetchAllProductsAdmin(), fetchCategories()]);
      setProducts(p);
      setCategories(c);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openNewProduct = () => {
    const firstCat = categories[0];
    setEditingProdId(null);
    setProdForm({
      ...EMPTY_PRODUCT,
      sku: `MJ-${Math.floor(1000 + Math.random() * 9000)}`,
      categoryId: firstCat?.id || 'cat-other',
      categoryName: firstCat?.name || 'Other Furniture',
    });
    setColorInput('');
    setImageUrlInput('');
    setProdModalOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setEditingProdId(p.id);
    setProdForm({
      name: p.name,
      slug: p.slug,
      sku: p.sku,
      categoryId: p.categoryId,
      categoryName: p.categoryName,
      description: p.description,
      price: p.price ?? null,
      discountedPrice: p.discountedPrice ?? null,
      hidePrice: p.hidePrice,
      stockQuantity: p.stockQuantity ?? 0,
      isMadeToOrder: p.isMadeToOrder,
      lowStockThreshold: p.lowStockThreshold ?? 2,
      availabilityStatus: p.availabilityStatus,
      dimensions: p.dimensions || '',
      material: p.material || '',
      colorOptions: p.colorOptions || [],
      customizationOptions: p.customizationOptions || '',
      images: p.images || [],
      featured: p.featured,
      publicationStatus: p.publicationStatus,
      viewCount: p.viewCount || 0,
      isDemo: p.isDemo || false,
    });
    setColorInput((p.colorOptions || []).join(', '));
    setImageUrlInput('');
    setProdModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPct(5);
    try {
      const res = await uploadImageToStorage({
        file,
        folder: 'products',
        onProgress: setUploadingPct,
      });
      setProdForm((prev) => ({ ...prev, images: [...(prev.images || []), res.url] }));
      notify('Product image uploaded.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploadingPct(null);
      e.target.value = '';
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      const colors = colorInput
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);
      const selectedCat = categories.find((c) => c.id === prodForm.categoryId);
      await saveProduct(
        {
          ...prodForm,
          slug: prodForm.slug.trim() || slugify(prodForm.name),
          categoryName: selectedCat?.name || prodForm.categoryName || 'Other Furniture',
          colorOptions: colors,
        },
        { uid: user.uid, email: user.email || '', role },
        editingProdId || undefined
      );
      setProdModalOpen(false);
      await Promise.all([loadData(), reloadShowroom()]);
      notify(editingProdId ? 'Product updated.' : 'Product created.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save product.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (p: Product) => {
    if (!user) return;
    const ok = await confirm({
      title: `Delete "${p.name}"?`,
      message: 'This permanently removes the product from Firestore and the public catalog.',
      confirmLabel: 'Delete Product',
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteProduct(p.id, { uid: user.uid, email: user.email || '', role });
      await Promise.all([loadData(), reloadShowroom()]);
      notify('Product deleted.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to delete product.', 'error');
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await saveCategory(
        {
          name: catForm.name,
          slug: slugify(catForm.name),
          description: catForm.description,
          imageUrl: catForm.imageUrl,
          displayOrder: Number(catForm.displayOrder || 1),
          isActive: catForm.isActive,
          isDemo: false,
        },
        { uid: user.uid, email: user.email || '', role },
        editingCatId || undefined
      );
      setCatModalOpen(false);
      await Promise.all([loadData(), reloadShowroom()]);
      notify(editingCatId ? 'Category updated.' : 'Category created.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save category.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCategory = async (cat: ProductCategory) => {
    if (!user) return;
    const inUse = products.some((p) => p.categoryId === cat.id);
    if (inUse) {
      notify('Cannot delete a category that still has assigned products. Reassign products first.', 'error');
      return;
    }
    const ok = await confirm({
      title: `Delete category "${cat.name}"?`,
      message: 'Unused categories can be removed safely.',
      confirmLabel: 'Delete Category',
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteCategory(cat.id, { uid: user.uid, email: user.email || '', role });
      await Promise.all([loadData(), reloadShowroom()]);
      notify('Category deleted.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const filteredProducts = products.filter(
    (p) =>
      !search.trim() ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase()) ||
      p.categoryName.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-[#111111]">Products &amp; Categories</h1>
          <p className="text-xs text-[#252525]/65 mt-1">Manage showroom catalog listings, pricing, visibility, and categories.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex border border-[#111111]/15 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setTab('products')}
              className={`px-3.5 py-1.5 text-xs font-medium ${tab === 'products' ? 'bg-[#111111] text-white' : 'text-[#252525]'}`}
            >
              Products ({products.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('categories')}
              className={`px-3.5 py-1.5 text-xs font-medium ${tab === 'categories' ? 'bg-[#111111] text-white' : 'text-[#252525]'}`}
            >
              Categories ({categories.length})
            </button>
          </div>
          {tab === 'products' ? (
            <button
              type="button"
              onClick={openNewProduct}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#111111] text-white text-xs font-medium hover:bg-[#252525] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" /> Add Product
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setEditingCatId(null);
                setCatForm({ name: '', description: '', imageUrl: '', displayOrder: categories.length + 1, isActive: true });
                setCatModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#111111] text-white text-xs font-medium hover:bg-[#252525] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" /> Add Category
            </button>
          )}
        </div>
      </div>

      {tab === 'products' ? (
        <div className="bg-white border border-[#111111]/10">
          <div className="p-4 border-b border-[#111111]/10 flex items-center gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#252525]/45 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by product name, SKU, or category..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-[#111111]/20"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#111111]/10 text-left text-[#252525]/60 bg-[#F8F6F0]/60">
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">SKU</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 text-right">Price</th>
                  <th className="py-3 px-4">Availability</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#111111]/8">
                {loading ? (
                  <tr><td colSpan={7} className="py-8 text-center text-[#252525]/55">Loading products...</td></tr>
                ) : filteredProducts.length === 0 ? (
                  <tr><td colSpan={7} className="py-10 text-center text-[#252525]/55">No products found. Click &ldquo;Add Product&rdquo; or load demo data from Overview.</td></tr>
                ) : (
                  filteredProducts.map((p) => (
                    <tr key={p.id} className="hover:bg-[#F8F6F0]/40">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-9 bg-[#F8F6F0] shrink-0 overflow-hidden border border-[#111111]/10">
                            <SafeImage src={p.images?.[0]} alt={p.name} className="w-full h-full object-cover" aspectClass="w-11 h-9" />
                          </div>
                          <div>
                            <p className="font-semibold text-[#111111]">{p.name}</p>
                            <p className="text-[11px] text-[#252525]/55">
                              {p.featured ? 'Featured · ' : ''}
                              {p.isDemo ? 'DEMO · ' : ''}
                              Views: {p.viewCount || 0}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono">{p.sku}</td>
                      <td className="py-3 px-4">{p.categoryName}</td>
                      <td className="py-3 px-4 text-right tabular-nums font-medium">
                        {p.hidePrice ? 'Request a Quote' : formatCurrency(p.discountedPrice ?? p.price, settings.currency)}
                      </td>
                      <td className="py-3 px-4 tabular-nums">
                        {p.isMadeToOrder ? 'Made to Order' : `${p.availabilityStatus} (${p.stockQuantity ?? 0})`}
                      </td>
                      <td className="py-3 px-4 capitalize font-medium">{p.publicationStatus}</td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditProduct(p)}
                          className="p-1.5 text-[#111111] hover:text-[#B08D26] mr-1"
                          aria-label={`Edit ${p.name}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteProduct(p)}
                          className="p-1.5 text-red-700 hover:text-red-900"
                          aria-label={`Delete ${p.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-[#111111]/10 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#111111]/10 text-left text-[#252525]/60 bg-[#F8F6F0]/60">
                <th className="py-3 px-4">Order</th>
                <th className="py-3 px-4">Category Name</th>
                <th className="py-3 px-4">Description</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#111111]/8">
              {categories.map((cat) => (
                <tr key={cat.id} className="hover:bg-[#F8F6F0]/40">
                  <td className="py-3 px-4 font-mono tabular-nums">{cat.displayOrder}</td>
                  <td className="py-3 px-4 font-semibold text-[#111111]">{cat.name}</td>
                  <td className="py-3 px-4 text-[#252525]/70 max-w-md truncate">{cat.description || '—'}</td>
                  <td className="py-3 px-4">{cat.isActive ? 'Active' : 'Hidden'}</td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCatId(cat.id);
                        setCatForm({
                          name: cat.name,
                          description: cat.description || '',
                          imageUrl: cat.imageUrl || '',
                          displayOrder: cat.displayOrder,
                          isActive: cat.isActive,
                        });
                        setCatModalOpen(true);
                      }}
                      className="p-1.5 text-[#111111] hover:text-[#B08D26] mr-1"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteCategory(cat)}
                      className="p-1.5 text-red-700 hover:text-red-900"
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

      {/* Product Create/Edit Modal */}
      {prodModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#111111]/15 max-w-2xl w-full p-6 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#111111]/10 mb-5">
              <h2 className="font-serif text-xl text-[#111111]">{editingProdId ? 'Edit Product' : 'Create Product'}</h2>
              <button type="button" onClick={() => setProdModalOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSaveProduct} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-medium mb-1">Product Name *</label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={prodForm.name}
                    onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                    className="w-full px-3 py-2 border border-[#111111]/20"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">SKU *</label>
                  <input
                    type="text"
                    required
                    maxLength={64}
                    value={prodForm.sku}
                    onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })}
                    className="w-full px-3 py-2 border border-[#111111]/20 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Category *</label>
                  <select
                    value={prodForm.categoryId}
                    onChange={(e) => {
                      const cat = categories.find((c) => c.id === e.target.value);
                      setProdForm({ ...prodForm, categoryId: e.target.value, categoryName: cat?.name || 'Other Furniture' });
                    }}
                    className="w-full px-3 py-2 border border-[#111111]/20 bg-white"
                  >
                    {categories.length === 0 && <option value="cat-other">Other Furniture</option>}
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Publication Status</label>
                  <select
                    value={prodForm.publicationStatus}
                    onChange={(e) => setProdForm({ ...prodForm, publicationStatus: e.target.value as PublicationStatus })}
                    className="w-full px-3 py-2 border border-[#111111]/20 bg-white"
                  >
                    <option value="published">Published (Live in Showroom)</option>
                    <option value="draft">Draft</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium mb-1">Description *</label>
                <textarea
                  required
                  rows={3}
                  maxLength={4000}
                  value={prodForm.description}
                  onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                  className="w-full px-3 py-2 border border-[#111111]/20"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block font-medium mb-1">Regular Price (PHP)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={prodForm.price ?? ''}
                    onChange={(e) => setProdForm({ ...prodForm, price: e.target.value === '' ? null : Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-[#111111]/20 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Discounted Price (Optional)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={prodForm.discountedPrice ?? ''}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, discountedPrice: e.target.value === '' ? null : Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 border border-[#111111]/20 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Availability</label>
                  <select
                    value={prodForm.availabilityStatus}
                    onChange={(e) => setProdForm({ ...prodForm, availabilityStatus: e.target.value as ProductAvailability })}
                    className="w-full px-3 py-2 border border-[#111111]/20 bg-white"
                  >
                    <option value="In Stock">In Stock</option>
                    <option value="Low Stock">Low Stock</option>
                    <option value="Made to Order">Made to Order</option>
                    <option value="Out of Stock">Out of Stock</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-5 py-1">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prodForm.hidePrice}
                    onChange={(e) => setProdForm({ ...prodForm, hidePrice: e.target.checked })}
                  />
                  Hide price publicly (show &ldquo;Request a Quote&rdquo;)
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prodForm.isMadeToOrder}
                    onChange={(e) =>
                      setProdForm({
                        ...prodForm,
                        isMadeToOrder: e.target.checked,
                        availabilityStatus: e.target.checked ? 'Made to Order' : prodForm.availabilityStatus,
                      })
                    }
                  />
                  Made-to-Order (no stock tracking required)
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prodForm.featured}
                    onChange={(e) => setProdForm({ ...prodForm, featured: e.target.checked })}
                  />
                  Feature on Homepage
                </label>
              </div>

              {!prodForm.isMadeToOrder && (
                <div className="grid grid-cols-2 gap-3.5">
                  <div>
                    <label className="block font-medium mb-1">Stock Quantity</label>
                    <input
                      type="number"
                      min={0}
                      value={prodForm.stockQuantity ?? 0}
                      onChange={(e) => setProdForm({ ...prodForm, stockQuantity: Number(e.target.value) })}
                      className="w-full px-3 py-2 border border-[#111111]/20 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Low-Stock Alert Threshold</label>
                    <input
                      type="number"
                      min={0}
                      value={prodForm.lowStockThreshold ?? 2}
                      onChange={(e) => setProdForm({ ...prodForm, lowStockThreshold: Number(e.target.value) })}
                      className="w-full px-3 py-2 border border-[#111111]/20 tabular-nums"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-medium mb-1">Dimensions</label>
                  <input
                    type="text"
                    value={prodForm.dimensions}
                    onChange={(e) => setProdForm({ ...prodForm, dimensions: e.target.value })}
                    placeholder="220cm W × 90cm D × 80cm H"
                    className="w-full px-3 py-2 border border-[#111111]/20"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Material</label>
                  <input
                    type="text"
                    value={prodForm.material}
                    onChange={(e) => setProdForm({ ...prodForm, material: e.target.value })}
                    placeholder="Solid Walnut, Woven Linen"
                    className="w-full px-3 py-2 border border-[#111111]/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-medium mb-1">Color Options (comma-separated)</label>
                  <input
                    type="text"
                    value={colorInput}
                    onChange={(e) => setColorInput(e.target.value)}
                    placeholder="Warm Ivory, Charcoal, Walnut"
                    className="w-full px-3 py-2 border border-[#111111]/20"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Customization Options</label>
                  <input
                    type="text"
                    value={prodForm.customizationOptions}
                    onChange={(e) => setProdForm({ ...prodForm, customizationOptions: e.target.value })}
                    placeholder="Custom fabric & dimensions available"
                    className="w-full px-3 py-2 border border-[#111111]/20"
                  />
                </div>
              </div>

              {/* Images */}
              <div className="bg-[#F8F6F0] p-4 border border-[#111111]/10 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-[#111111]">Product Images</span>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#111111]/20 cursor-pointer hover:bg-[#111111] hover:text-white">
                    <Upload className="w-3.5 h-3.5" />
                    {uploadingPct !== null ? `${uploadingPct}%` : 'Upload Image'}
                    <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                  </label>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                    placeholder="Or paste an image URL and click Add..."
                    className="flex-1 px-3 py-1.5 bg-white border border-[#111111]/20"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!imageUrlInput.trim()) return;
                      setProdForm((p) => ({ ...p, images: [...(p.images || []), imageUrlInput.trim()] }));
                      setImageUrlInput('');
                    }}
                    className="px-3 py-1.5 bg-[#111111] text-white"
                  >
                    Add
                  </button>
                </div>
                {prodForm.images && prodForm.images.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {prodForm.images.map((url, i) => (
                      <div key={i} className="relative w-16 h-16 border border-[#111111]/15 overflow-hidden">
                        <SafeImage src={url} alt={`Product ${i + 1}`} className="w-full h-full object-cover" aspectClass="w-16 h-16" />
                        <button
                          type="button"
                          onClick={() => setProdForm((p) => ({ ...p, images: (p.images || []).filter((_, idx) => idx !== i) }))}
                          className="absolute top-0.5 right-0.5 bg-black/75 text-white p-0.5"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-[#111111]/10">
                <button type="button" onClick={() => setProdModalOpen(false)} className="px-4 py-2 border border-[#111111]/20">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-[#111111] text-white font-medium hover:bg-[#252525] disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingProdId ? 'Update Product' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Category Modal */}
      {catModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white border border-[#111111]/15 max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#111111]/10 mb-4">
              <h2 className="font-serif text-xl">{editingCatId ? 'Edit Category' : 'Add Category'}</h2>
              <button type="button" onClick={() => setCatModalOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSaveCategory} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium mb-1">Category Name *</label>
                <input
                  type="text"
                  required
                  value={catForm.name}
                  onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-[#111111]/20"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Description</label>
                <textarea
                  rows={2}
                  value={catForm.description}
                  onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
                  className="w-full px-3 py-2 border border-[#111111]/20"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Display Order</label>
                  <input
                    type="number"
                    value={catForm.displayOrder}
                    onChange={(e) => setCatForm({ ...catForm, displayOrder: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-[#111111]/20"
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={catForm.isActive}
                      onChange={(e) => setCatForm({ ...catForm, isActive: e.target.checked })}
                    />
                    Active in Catalog
                  </label>
                </div>
              </div>
              <div>
                <label className="block font-medium mb-1">Cover Image URL</label>
                <input
                  type="text"
                  value={catForm.imageUrl}
                  onChange={(e) => setCatForm({ ...catForm, imageUrl: e.target.value })}
                  className="w-full px-3 py-2 border border-[#111111]/20"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#111111]/10">
                <button type="button" onClick={() => setCatModalOpen(false)} className="px-4 py-2 border border-[#111111]/20">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="px-5 py-2 bg-[#111111] text-white font-medium">
                  {saving ? 'Saving...' : 'Save Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
