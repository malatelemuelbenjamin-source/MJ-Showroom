import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  DEFAULT_BUSINESS_SETTINGS,
  DEMO_CATEGORIES,
  DEMO_PORTFOLIO,
  DEMO_PRODUCTS,
  DEMO_SERVICES,
  DEMO_TESTIMONIALS,
} from '../data/demoSeedData';
import {
  fetchCategories,
  fetchPublishedPortfolio,
  fetchPublishedProducts,
  fetchPublishedServices,
  fetchPublishedTestimonials,
  getBusinessSettings,
} from '../services/firestoreService';
import type {
  BusinessSettings,
  InteriorService,
  PortfolioItem,
  Product,
  ProductCategory,
  Testimonial,
} from '../types';

interface ShowroomContextValue {
  settings: BusinessSettings;
  categories: ProductCategory[];
  products: Product[];
  services: InteriorService[];
  portfolio: PortfolioItem[];
  testimonials: Testimonial[];
  loading: boolean;
  isUsingPreviewCatalog: boolean;
  reloadShowroom: () => Promise<void>;
}

const ShowroomContext = createContext<ShowroomContextValue | null>(null);

export function ShowroomProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<BusinessSettings>(DEFAULT_BUSINESS_SETTINGS);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [services, setServices] = useState<InteriorService[]>([]);
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [loading, setLoading] = useState(true);
  const [isUsingPreviewCatalog, setIsUsingPreviewCatalog] = useState(false);

  const reloadShowroom = useCallback(async () => {
    setLoading(true);
    try {
      const [dbSettings, dbCats, dbProds, dbSvcs, dbPort, dbTests] = await Promise.all([
        getBusinessSettings().catch(() => null),
        fetchCategories().catch(() => []),
        fetchPublishedProducts().catch(() => []),
        fetchPublishedServices().catch(() => []),
        fetchPublishedPortfolio().catch(() => []),
        fetchPublishedTestimonials().catch(() => []),
      ]);

      const mergedSettings = dbSettings ? { ...DEFAULT_BUSINESS_SETTINGS, ...dbSettings } : DEFAULT_BUSINESS_SETTINGS;
      setSettings(mergedSettings);

      // Update SEO document title & meta description dynamically
      if (mergedSettings.seoTitle) {
        document.title = mergedSettings.seoTitle;
      }

      const hasLiveCatalog = dbProds.length > 0 || dbSvcs.length > 0 || dbPort.length > 0;
      setIsUsingPreviewCatalog(!hasLiveCatalog);

      setCategories(dbCats.length > 0 ? dbCats : (DEMO_CATEGORIES as ProductCategory[]));
      setProducts(dbProds.length > 0 ? dbProds : (DEMO_PRODUCTS as Product[]));
      setServices(dbSvcs.length > 0 ? dbSvcs : (DEMO_SERVICES as InteriorService[]));
      setPortfolio(dbPort.length > 0 ? dbPort : (DEMO_PORTFOLIO as PortfolioItem[]));
      setTestimonials(dbTests.length > 0 ? dbTests : (DEMO_TESTIMONIALS as Testimonial[]));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reloadShowroom();
  }, [reloadShowroom]);

  return (
    <ShowroomContext.Provider
      value={{
        settings,
        categories,
        products,
        services,
        portfolio,
        testimonials,
        loading,
        isUsingPreviewCatalog,
        reloadShowroom,
      }}
    >
      {children}
    </ShowroomContext.Provider>
  );
}

export function useShowroom(): ShowroomContextValue {
  const ctx = useContext(ShowroomContext);
  if (!ctx) throw new Error('useShowroom must be used inside ShowroomProvider');
  return ctx;
}
