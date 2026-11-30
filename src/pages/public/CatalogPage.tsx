import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal } from 'lucide-react';
import { useShowroom } from '../../context/ShowroomContext';
import { formatCurrency } from '../../utils/format';
import { SafeImage } from '../../components/common/UiPrimitives';

const PAGE_SIZE = 9;

export function CatalogPage() {
  const { products, categories, settings, loading, isUsingPreviewCatalog } = useShowroom();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCategory = searchParams.get('category') || 'all';

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'name'>('featured');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      const catMatch =
        selectedCategory === 'all' ||
        p.categoryId === selectedCategory ||
        p.categoryName.toLowerCase() === selectedCategory.toLowerCase();
      const textMatch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q) ||
        (p.material || '').toLowerCase().includes(q);
      return catMatch && textMatch;
    });

    const getEffectivePrice = (item: (typeof products)[number]) => {
      if (item.hidePrice || item.price === null || item.price === undefined) return Number.MAX_SAFE_INTEGER;
      return item.discountedPrice ?? item.price;
    };

    return [...list].sort((a, b) => {
      if (sortBy === 'price-asc') return getEffectivePrice(a) - getEffectivePrice(b);
      if (sortBy === 'price-desc') {
        const pa = a.hidePrice ? -1 : a.discountedPrice ?? a.price ?? -1;
        const pb = b.hidePrice ? -1 : b.discountedPrice ?? b.price ?? -1;
        return pb - pa;
      }
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return Number(b.featured) - Number(a.featured);
    });
  }, [products, search, selectedCategory, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleCategoryChange = (catId: string) => {
    setSelectedCategory(catId);
    setPage(1);
    if (catId === 'all') {
      searchParams.delete('category');
    } else {
      searchParams.set('category', catId);
    }
    setSearchParams(searchParams, { replace: true });
  };

  return (
    <div className="bg-white min-h-screen">
      {/* Header */}
      <section className="bg-[#F8F6F0] border-b border-[#111111]/10 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs tracking-[0.2em] uppercase text-[#B08D26] font-medium mb-2">
            Digital Showroom {isUsingPreviewCatalog ? '· Demo Preview' : ''}
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl text-[#111111] mb-3">Furniture Catalog</h1>
          <p className="text-sm text-[#252525]/75 max-w-2xl leading-relaxed">
            Explore ready-to-order pieces and made-to-measure bespoke furnishings. Items without a fixed list price are tailored to your exact space via our quotation desk.
          </p>
        </div>
      </section>

      {/* Search, Filter & Sort Controls */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 pb-6 border-b border-[#111111]/10">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#252525]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search furniture, material, or SKU..."
              className="w-full pl-10 pr-4 py-2.5 text-sm border border-[#111111]/20 focus:border-[#111111] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-xs text-[#252525]/70">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <label htmlFor="sort-select">Sort:</label>
            </div>
            <select
              id="sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="px-3.5 py-2.5 text-sm border border-[#111111]/20 bg-white focus:border-[#111111] focus:outline-none"
            >
              <option value="featured">Featured First</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="name">Alphabetical (A–Z)</option>
            </select>
          </div>
        </div>

        {/* Category Interactive Filter Bar */}
        <div className="flex items-center gap-2 overflow-x-auto py-4 border-b border-[#111111]/8">
          <button
            type="button"
            onClick={() => handleCategoryChange('all')}
            className={`px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              selectedCategory === 'all'
                ? 'bg-[#111111] text-white'
                : 'bg-[#F8F6F0] text-[#252525] hover:bg-[#111111]/10'
            }`}
          >
            All Categories ({products.length})
          </button>
          {categories
            .filter((c) => c.isActive)
            .map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategoryChange(cat.id)}
                className={`px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  selectedCategory === cat.id
                    ? 'bg-[#111111] text-white'
                    : 'bg-[#F8F6F0] text-[#252525] hover:bg-[#111111]/10'
                }`}
              >
                {cat.name}
              </button>
            ))}
        </div>

        {/* Results Count */}
        <div className="py-5 flex items-center justify-between text-xs text-[#252525]/65">
          <p className="tabular-nums">
            Showing {paginated.length} of {filtered.length} item{filtered.length === 1 ? '' : 's'}
          </p>
          {selectedCategory !== 'all' && (
            <button
              type="button"
              onClick={() => handleCategoryChange('all')}
              className="text-[#111111] underline hover:text-[#B08D26]"
            >
              Reset category filter
            </button>
          )}
        </div>

        {/* Product Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="animate-pulse space-y-3">
                <div className="aspect-[4/3] bg-[#F8F6F0]" />
                <div className="h-4 bg-[#F8F6F0] w-3/4" />
                <div className="h-3 bg-[#F8F6F0] w-1/3" />
              </div>
            ))}
          </div>
        ) : paginated.length === 0 ? (
          <div className="py-20 text-center border border-[#111111]/10 bg-[#F8F6F0]/50 px-6">
            <h2 className="font-serif text-2xl text-[#111111] mb-2">No matching furniture found</h2>
            <p className="text-sm text-[#252525]/70 max-w-md mx-auto mb-6">
              Try clearing your search filter, or request a bespoke made-to-order piece designed to your exact measurements.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  handleCategoryChange('all');
                }}
                className="px-5 py-2.5 border border-[#111111]/25 text-xs font-medium text-[#111111] hover:bg-white"
              >
                Clear Filters
              </button>
              <Link
                to="/quotation"
                className="px-5 py-2.5 bg-[#111111] text-white text-xs font-medium hover:bg-[#252525]"
              >
                Request Custom Piece
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 pb-10">
            {paginated.map((product) => (
              <article key={product.id} className="group flex flex-col">
                <Link to={`/catalog/${product.slug}`} className="block">
                  <div className="aspect-[4/3] bg-[#F8F6F0] border border-[#111111]/10 overflow-hidden mb-4">
                    <SafeImage
                      src={product.images?.[0]}
                      alt={product.name}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </div>
                </Link>
                <div className="flex items-center gap-2 text-xs text-[#252525]/60 mb-1">
                  <span>{product.categoryName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{product.availabilityStatus}</span>
                </div>
                <Link to={`/catalog/${product.slug}`}>
                  <h2 className="font-serif text-lg text-[#111111] group-hover:text-[#B08D26] transition-colors mb-1">
                    {product.name}
                  </h2>
                </Link>
                {product.material && (
                  <p className="text-xs text-[#252525]/65 line-clamp-1 mb-2.5">{product.material}</p>
                )}
                <div className="mt-auto pt-3 border-t border-[#111111]/8 flex items-center justify-between gap-2">
                  <div className="text-sm font-semibold tabular-nums">
                    {product.hidePrice ? (
                      <span className="text-[#B08D26]">Request a Quote</span>
                    ) : product.discountedPrice ? (
                      <div className="flex items-baseline gap-2">
                        <span className="text-[#111111]">{formatCurrency(product.discountedPrice, settings.currency)}</span>
                        <span className="text-xs text-[#252525]/45 line-through font-normal">
                          {formatCurrency(product.price, settings.currency)}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[#111111]">{formatCurrency(product.price, settings.currency)}</span>
                    )}
                  </div>
                  <Link
                    to={`/catalog/${product.slug}`}
                    className="text-xs font-medium text-[#111111] hover:text-[#B08D26] whitespace-nowrap"
                  >
                    Details →
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 py-8 border-t border-[#111111]/10">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-4 py-2 text-xs font-medium border border-[#111111]/20 disabled:opacity-40 hover:bg-[#F8F6F0]"
            >
              Previous
            </button>
            <span className="text-xs text-[#252525]/70 px-3 tabular-nums">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-4 py-2 text-xs font-medium border border-[#111111]/20 disabled:opacity-40 hover:bg-[#F8F6F0]"
            >
              Next
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
