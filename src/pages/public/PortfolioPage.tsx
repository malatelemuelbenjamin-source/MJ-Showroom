import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin } from 'lucide-react';
import { useShowroom } from '../../context/ShowroomContext';
import { SafeImage } from '../../components/common/UiPrimitives';

export function PortfolioPage() {
  const { portfolio, isUsingPreviewCatalog } = useShowroom();
  const [statusFilter, setStatusFilter] = useState<'All' | 'Completed' | 'Ongoing' | 'Planning' | 'On Hold'>('All');

  const filtered = useMemo(() => {
    if (statusFilter === 'All') return portfolio;
    return portfolio.filter((p) => p.status === statusFilter);
  }, [portfolio, statusFilter]);

  return (
    <div className="bg-white min-h-screen">
      <section className="bg-[#F8F6F0] border-b border-[#111111]/10 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs tracking-[0.2em] uppercase text-[#B08D26] font-medium mb-2">
            Design Portfolio {isUsingPreviewCatalog ? '· Demonstration Showcase' : ''}
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl text-[#111111] mb-3">Interior Design Portfolio</h1>
          <p className="text-sm text-[#252525]/75 max-w-2xl leading-relaxed">
            Explore completed transformations and ongoing residential projects showcasing custom furniture, architectural millwork, and curated spatial styling.
          </p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center gap-2 overflow-x-auto pb-6 border-b border-[#111111]/10">
          {(['All', 'Completed', 'Ongoing', 'Planning', 'On Hold'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                statusFilter === st ? 'bg-[#111111] text-white' : 'bg-[#F8F6F0] text-[#252525] hover:bg-[#111111]/10'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="py-20 text-center bg-[#F8F6F0]/50 border border-[#111111]/10 mt-8">
            <h2 className="font-serif text-2xl text-[#111111] mb-2">No published projects in this status</h2>
            <p className="text-sm text-[#252525]/70">Select another status tab to view available showcases.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10 py-10">
            {filtered.map((item) => (
              <Link key={item.id} to={`/portfolio/${item.id}`} className="group block">
                <div className="aspect-[4/3] bg-[#F8F6F0] border border-[#111111]/10 overflow-hidden mb-4">
                  <SafeImage
                    src={item.afterImage || item.galleryImages?.[0]}
                    alt={item.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#252525]/65 mb-1.5">
                  <span>{item.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[#111111]">{item.status}</span>
                  {item.completionDate && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{item.completionDate}</span>
                    </>
                  )}
                  {item.showLocation && item.location && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {item.location}
                      </span>
                    </>
                  )}
                </div>
                <h2 className="font-serif text-2xl text-[#111111] group-hover:text-[#B08D26] transition-colors mb-2">
                  {item.title}
                </h2>
                <p className="text-sm text-[#252525]/75 leading-relaxed line-clamp-3">{item.description}</p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function PortfolioDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { portfolio } = useShowroom();
  const item = portfolio.find((p) => p.id === id);
  const [viewMode, setViewMode] = useState<'after' | 'before'>('after');

  if (!item) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-24 text-center">
        <h1 className="font-serif text-3xl text-[#111111] mb-3">Project not found</h1>
        <Link to="/portfolio" className="px-6 py-3 bg-[#111111] text-white text-sm font-medium">
          Back to Portfolio
        </Link>
      </div>
    );
  }

  const hasBeforeAfter = Boolean(item.beforeImage && item.afterImage);

  return (
    <div className="bg-white min-h-screen py-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <Link
          to="/portfolio"
          className="inline-flex items-center gap-2 text-xs font-medium text-[#252525]/70 hover:text-[#111111] mb-8"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Portfolio
        </Link>

        <div className="max-w-3xl mb-8">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#252525]/65 mb-2">
            <span>{item.category}</span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-[#111111]">{item.status}</span>
            {item.completionDate && (
              <>
                <span aria-hidden="true">·</span>
                <span>{item.completionDate}</span>
              </>
            )}
            {item.showLocation && item.location && (
              <>
                <span aria-hidden="true">·</span>
                <span>{item.location}</span>
              </>
            )}
          </div>
          <h1 className="font-serif text-3xl sm:text-5xl text-[#111111] mb-4">{item.title}</h1>
          <p className="text-base text-[#252525]/80 leading-relaxed">{item.description}</p>
        </div>

        {/* Before & After Interactive Comparison */}
        {hasBeforeAfter ? (
          <div className="mb-12">
            <div className="flex items-center justify-between gap-4 mb-4">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#B08D26]">
                Transformation View: {viewMode === 'after' ? 'After Transformation' : 'Before Reference'}
              </p>
              <div className="inline-flex border border-[#111111]/15 p-0.5 bg-[#F8F6F0]">
                <button
                  type="button"
                  onClick={() => setViewMode('before')}
                  className={`px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    viewMode === 'before' ? 'bg-[#111111] text-white' : 'text-[#252525]'
                  }`}
                >
                  Before
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('after')}
                  className={`px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    viewMode === 'after' ? 'bg-[#111111] text-white' : 'text-[#252525]'
                  }`}
                >
                  After
                </button>
              </div>
            </div>
            <div className="aspect-[16/9] bg-[#F8F6F0] border border-[#111111]/10 overflow-hidden">
              <SafeImage
                src={viewMode === 'after' ? item.afterImage : item.beforeImage}
                alt={`${item.title} — ${viewMode}`}
                className="w-full h-full object-cover"
                aspectClass="aspect-[16/9]"
              />
            </div>
          </div>
        ) : (
          <div className="aspect-[16/9] bg-[#F8F6F0] border border-[#111111]/10 overflow-hidden mb-12">
            <SafeImage
              src={item.afterImage || item.galleryImages?.[0]}
              alt={item.title}
              className="w-full h-full object-cover"
              aspectClass="aspect-[16/9]"
            />
          </div>
        )}

        {/* Project Gallery */}
        {item.galleryImages && item.galleryImages.length > 0 && (
          <section className="mb-14">
            <h2 className="font-serif text-2xl text-[#111111] mb-6">Project Gallery</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {item.galleryImages.map((img, i) => (
                <div key={i} className="aspect-[4/3] bg-[#F8F6F0] border border-[#111111]/10 overflow-hidden">
                  <SafeImage src={img} alt={`${item.title} photo ${i + 1}`} className="w-full h-full object-cover" />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* CTA Banner */}
        <div className="bg-[#111111] text-white p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <h2 className="font-serif text-2xl text-white mb-2">Planning a similar interior transformation?</h2>
            <p className="text-sm text-white/75">
              Request an itemized quotation or schedule a design consultation with our team.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link to="/quotation" className="px-5 py-3 bg-[#D4AF37] text-[#111111] text-xs font-semibold hover:bg-[#E6C875]">
              Request Quotation
            </Link>
            <Link to="/booking" className="px-5 py-3 border border-white/25 text-white text-xs font-medium hover:border-[#E6C875]">
              Book Consultation
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
