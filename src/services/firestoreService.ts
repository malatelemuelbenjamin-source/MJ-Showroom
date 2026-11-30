import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase/config';
import {
  DEFAULT_BUSINESS_SETTINGS,
  DEMO_CATEGORIES,
  DEMO_PORTFOLIO,
  DEMO_PRODUCTS,
  DEMO_SERVICES,
  DEMO_TESTIMONIALS,
} from '../data/demoSeedData';
import type {
  ActivityLog,
  AppNotification,
  BookedSlot,
  Booking,
  BookingStatus,
  BusinessSettings,
  ContactMethod,
  ExpenseRecord,
  Inquiry,
  InquiryType,
  InteriorService,
  InventoryMovement,
  LeadStatus,
  PaymentMethod,
  PaymentRecord,
  PortfolioItem,
  Product,
  ProductCategory,
  Project,
  ProjectStatus,
  Quotation,
  QuotationLineItem,
  QuotationStatus,
  Testimonial,
  UserRecord,
  UserRole,
} from '../types';
import { buildSlotKey, generateReferenceNumber, slugify } from '../utils/format';

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

function clampStr(val: string | undefined | null, max: number): string | undefined {
  if (val === undefined || val === null) return undefined;
  return val.trim().slice(0, max);
}

function genDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

function mapDocs<T>(snap: { docs: Array<{ id: string; data: () => DocumentData }> }): T[] {
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
}

// ==================== ACTIVITY LOGS & NOTIFICATIONS ====================

export async function logActivity(params: {
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId?: string;
  details?: string;
}): Promise<void> {
  const id = genDocId('log');
  const path = `activityLogs/${id}`;
  try {
    await setDoc(
      doc(db, 'activityLogs', id),
      stripUndefined({
        actorUid: params.actorUid,
        actorEmail: clampStr(params.actorEmail, 254) || 'unknown@user',
        actorRole: clampStr(params.actorRole, 30) || 'STAFF',
        action: clampStr(params.action, 120) || 'action',
        targetType: clampStr(params.targetType, 60) || 'system',
        targetId: clampStr(params.targetId, 128),
        details: clampStr(params.details, 1000),
        createdAt: serverTimestamp(),
      })
    );
  } catch (err) {
    console.warn('Activity log write skipped:', err);
  }
}

export async function createNotification(params: {
  recipientRole: 'ADMIN' | 'CUSTOMER';
  recipientUid?: string | null;
  title: string;
  message: string;
  type: AppNotification['type'];
  link?: string;
}): Promise<void> {
  const id = genDocId('ntf');
  try {
    await setDoc(
      doc(db, 'notifications', id),
      stripUndefined({
        recipientRole: params.recipientRole,
        recipientUid: params.recipientUid || undefined,
        title: clampStr(params.title, 160) || 'Notification',
        message: clampStr(params.message, 600) || '',
        type: params.type,
        link: clampStr(params.link, 300),
        isRead: false,
        createdAt: serverTimestamp(),
      })
    );
  } catch (err) {
    console.warn('Notification write warning:', err);
  }
}

export async function markNotificationRead(id: string): Promise<void> {
  const path = `notifications/${id}`;
  try {
    await updateDoc(doc(db, 'notifications', id), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ==================== BUSINESS SETTINGS ====================

export async function getBusinessSettings(): Promise<BusinessSettings | null> {
  const path = 'businessSettings/main';
  try {
    const snap = await getDoc(doc(db, 'businessSettings', 'main'));
    if (!snap.exists()) return null;
    return snap.data() as BusinessSettings;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveBusinessSettings(
  settings: Partial<BusinessSettings>,
  actor: { uid: string; email: string; role: string }
): Promise<void> {
  const path = 'businessSettings/main';
  try {
    const existingSnap = await getDoc(doc(db, 'businessSettings', 'main'));
    const base = existingSnap.exists()
      ? (existingSnap.data() as BusinessSettings)
      : DEFAULT_BUSINESS_SETTINGS;

    const merged = stripUndefined({
      businessName: clampStr(settings.businessName ?? base.businessName, 160) || DEFAULT_BUSINESS_SETTINGS.businessName,
      tagline: clampStr(settings.tagline ?? base.tagline, 240) || DEFAULT_BUSINESS_SETTINGS.tagline,
      logoUrl: clampStr(settings.logoUrl ?? base.logoUrl, 1000) ?? '',
      phone: clampStr(settings.phone ?? base.phone, 40) || DEFAULT_BUSINESS_SETTINGS.phone,
      email: clampStr(settings.email ?? base.email, 254) ?? '',
      address: clampStr(settings.address ?? base.address, 400) ?? '',
      operatingHours: clampStr(settings.operatingHours ?? base.operatingHours, 200) ?? '',
      facebookUrl: clampStr(settings.facebookUrl ?? base.facebookUrl, 500) ?? '',
      messengerUrl: clampStr(settings.messengerUrl ?? base.messengerUrl, 500) ?? '',
      instagramUrl: clampStr(settings.instagramUrl ?? base.instagramUrl, 500) ?? '',
      currency: clampStr(settings.currency ?? base.currency, 10) || 'PHP',
      timezone: clampStr(settings.timezone ?? base.timezone, 60) || 'Asia/Manila',
      quotationValidityDays: Number(settings.quotationValidityDays ?? base.quotationValidityDays ?? 14),
      requireLoginForRequests: Boolean(settings.requireLoginForRequests ?? base.requireLoginForRequests ?? false),
      maintenanceMode: Boolean(settings.maintenanceMode ?? base.maintenanceMode ?? false),
      promoBannerEnabled: Boolean(settings.promoBannerEnabled ?? base.promoBannerEnabled ?? false),
      promoBannerText: clampStr(settings.promoBannerText ?? base.promoBannerText, 240) ?? '',
      promoBannerLink: clampStr(settings.promoBannerLink ?? base.promoBannerLink, 200) ?? '',
      aboutIntro: clampStr(settings.aboutIntro ?? base.aboutIntro, 3000) ?? '',
      aboutMission: clampStr(settings.aboutMission ?? base.aboutMission, 1500) ?? '',
      aboutVision: clampStr(settings.aboutVision ?? base.aboutVision, 1500) ?? '',
      aboutValues: (settings.aboutValues ?? base.aboutValues ?? []).slice(0, 12),
      availableTimeSlots: (settings.availableTimeSlots ?? base.availableTimeSlots ?? DEFAULT_BUSINESS_SETTINGS.availableTimeSlots!).slice(0, 20),
      blockedDates: (settings.blockedDates ?? base.blockedDates ?? []).slice(0, 100),
      setupCompleted: Boolean(settings.setupCompleted ?? base.setupCompleted ?? false),
      seoTitle: clampStr(settings.seoTitle ?? base.seoTitle, 160) ?? '',
      seoDescription: clampStr(settings.seoDescription ?? base.seoDescription, 320) ?? '',
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'businessSettings', 'main'), merged);
    await logActivity({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'Updated Business Settings',
      targetType: 'businessSettings',
      targetId: 'main',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ==================== PUBLIC CATALOG READS ====================

export async function fetchCategories(): Promise<ProductCategory[]> {
  try {
    const snap = await getDocs(collection(db, 'productCategories'));
    return mapDocs<ProductCategory>(snap).sort((a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'productCategories');
  }
}

export async function fetchPublishedProducts(): Promise<Product[]> {
  try {
    const q = query(collection(db, 'products'), where('publicationStatus', '==', 'published'));
    const snap = await getDocs(q);
    return mapDocs<Product>(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }
}

export async function fetchAllProductsAdmin(): Promise<Product[]> {
  try {
    const snap = await getDocs(collection(db, 'products'));
    return mapDocs<Product>(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }
}

export async function fetchPublishedServices(): Promise<InteriorService[]> {
  try {
    const q = query(collection(db, 'services'), where('publicationStatus', '==', 'published'));
    const snap = await getDocs(q);
    return mapDocs<InteriorService>(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'services');
  }
}

export async function fetchAllServicesAdmin(): Promise<InteriorService[]> {
  try {
    const snap = await getDocs(collection(db, 'services'));
    return mapDocs<InteriorService>(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'services');
  }
}

export async function fetchPublishedPortfolio(): Promise<PortfolioItem[]> {
  try {
    const q = query(collection(db, 'portfolioItems'), where('publicationStatus', '==', 'published'));
    const snap = await getDocs(q);
    return mapDocs<PortfolioItem>(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'portfolioItems');
  }
}

export async function fetchAllPortfolioAdmin(): Promise<PortfolioItem[]> {
  try {
    const snap = await getDocs(collection(db, 'portfolioItems'));
    return mapDocs<PortfolioItem>(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'portfolioItems');
  }
}

export async function fetchPublishedTestimonials(): Promise<Testimonial[]> {
  try {
    const q = query(collection(db, 'testimonials'), where('published', '==', true));
    const snap = await getDocs(q);
    return mapDocs<Testimonial>(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'testimonials');
  }
}

export async function fetchBookedSlots(): Promise<BookedSlot[]> {
  try {
    const snap = await getDocs(collection(db, 'bookedSlots'));
    return mapDocs<BookedSlot>(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'bookedSlots');
  }
}

export async function incrementProductViewCount(productId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'products', productId), {
      viewCount: increment(1),
    });
  } catch {
    // Non-critical telemetry; ignore if doc is preview-only
  }
}

// ==================== DEMO SEED & CLEAR ====================

export async function seedDemoData(actor: { uid: string; email: string; role: string }): Promise<void> {
  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    const settingsSnap = await getDoc(doc(db, 'businessSettings', 'main'));
    if (!settingsSnap.exists()) {
      batch.set(doc(db, 'businessSettings', 'main'), {
        ...DEFAULT_BUSINESS_SETTINGS,
        updatedAt: now,
      });
    }

    const existingIds = async (colName: string) => {
      const snap = await getDocs(collection(db, colName));
      return new Set(snap.docs.map((d) => d.id));
    };

    const [catIds, prodIds, svcIds, portIds, testIds] = await Promise.all([
      existingIds('productCategories'),
      existingIds('products'),
      existingIds('services'),
      existingIds('portfolioItems'),
      existingIds('testimonials'),
    ]);

    for (const cat of DEMO_CATEGORIES) {
      if (catIds.has(cat.id)) continue;
      const { id, ...rest } = cat;
      batch.set(doc(db, 'productCategories', id), stripUndefined({ ...rest, createdAt: now, updatedAt: now }));
    }

    for (const prod of DEMO_PRODUCTS) {
      if (prodIds.has(prod.id)) continue;
      const { id, ...rest } = prod;
      batch.set(doc(db, 'products', id), stripUndefined({ ...rest, createdAt: now, updatedAt: now }));
    }

    for (const svc of DEMO_SERVICES) {
      if (svcIds.has(svc.id)) continue;
      const { id, ...rest } = svc;
      batch.set(doc(db, 'services', id), stripUndefined({ ...rest, createdAt: now, updatedAt: now }));
    }

    for (const port of DEMO_PORTFOLIO) {
      if (portIds.has(port.id)) continue;
      const { id, ...rest } = port;
      batch.set(doc(db, 'portfolioItems', id), stripUndefined({ ...rest, createdAt: now, updatedAt: now }));
    }

    for (const t of DEMO_TESTIMONIALS) {
      if (testIds.has(t.id)) continue;
      const { id, ...rest } = t;
      batch.set(doc(db, 'testimonials', id), stripUndefined({ ...rest, createdAt: now }));
    }

    await batch.commit();
    await logActivity({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'Seeded Demo Showroom Records',
      targetType: 'system',
      details: 'Loaded sample categories, products, services, portfolio showcases, and demo testimonials.',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'demo-seed');
  }
}

export async function clearDemoData(actor: { uid: string; email: string; role: string }): Promise<number> {
  try {
    let deletedCount = 0;
    const collections = ['products', 'services', 'portfolioItems', 'testimonials'];
    for (const colName of collections) {
      const q = query(collection(db, colName), where('isDemo', '==', true));
      const snap = await getDocs(q);
      for (const d of snap.docs) {
        await deleteDoc(doc(db, colName, d.id));
        deletedCount += 1;
      }
    }
    await logActivity({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'Cleared Demo Showroom Records',
      targetType: 'system',
      details: `Removed ${deletedCount} clearly marked demo items.`,
    });
    return deletedCount;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'demo-clear');
  }
}

// ==================== CATEGORY CRUD ====================

export async function saveCategory(
  data: Omit<ProductCategory, 'id' | 'createdAt' | 'updatedAt'>,
  actor: { uid: string; email: string; role: string },
  existingId?: string
): Promise<string> {
  const id = existingId || genDocId('cat');
  const path = `productCategories/${id}`;
  try {
    const payload = stripUndefined({
      name: clampStr(data.name, 100) || 'Category',
      slug: clampStr(data.slug || slugify(data.name), 120) || id,
      description: clampStr(data.description, 600),
      imageUrl: clampStr(data.imageUrl, 1000),
      displayOrder: Number(data.displayOrder || 0),
      isActive: Boolean(data.isActive),
      isDemo: Boolean(data.isDemo ?? false),
      updatedAt: serverTimestamp(),
    });
    if (existingId) {
      await updateDoc(doc(db, 'productCategories', id), payload);
    } else {
      await setDoc(doc(db, 'productCategories', id), { ...payload, createdAt: serverTimestamp() });
    }
    await logActivity({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: existingId ? 'Updated Category' : 'Created Category',
      targetType: 'productCategories',
      targetId: id,
      details: data.name,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteCategory(id: string, actor: { uid: string; email: string; role: string }): Promise<void> {
  const path = `productCategories/${id}`;
  try {
    await deleteDoc(doc(db, 'productCategories', id));
    await logActivity({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'Deleted Category',
      targetType: 'productCategories',
      targetId: id,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== PRODUCT CRUD & INVENTORY ====================

export async function saveProduct(
  data: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>,
  actor: { uid: string; email: string; role: string },
  existingId?: string
): Promise<string> {
  const id = existingId || genDocId('prod');
  const path = `products/${id}`;
  try {
    const payload = stripUndefined({
      name: clampStr(data.name, 160) || 'Product',
      slug: clampStr(data.slug || slugify(data.name), 180) || id,
      sku: clampStr(data.sku, 64) || `MJ-${Date.now().toString().slice(-5)}`,
      categoryId: clampStr(data.categoryId, 128) || 'cat-other',
      categoryName: clampStr(data.categoryName, 100) || 'Other Furniture',
      description: clampStr(data.description, 4000) || 'Furniture piece from MJ Golden Home.',
      price: data.price !== null && data.price !== undefined && !Number.isNaN(Number(data.price)) ? Number(data.price) : null,
      discountedPrice:
        data.discountedPrice !== null && data.discountedPrice !== undefined && !Number.isNaN(Number(data.discountedPrice))
          ? Number(data.discountedPrice)
          : null,
      hidePrice: Boolean(data.hidePrice),
      stockQuantity: data.isMadeToOrder
        ? null
        : Number.isFinite(Number(data.stockQuantity))
        ? Number(data.stockQuantity)
        : 0,
      isMadeToOrder: Boolean(data.isMadeToOrder),
      lowStockThreshold: Number(data.lowStockThreshold ?? 2),
      availabilityStatus: data.availabilityStatus,
      dimensions: clampStr(data.dimensions, 200),
      material: clampStr(data.material, 200),
      colorOptions: (data.colorOptions || []).filter(Boolean).slice(0, 20),
      customizationOptions: clampStr(data.customizationOptions, 600),
      images: (data.images || []).filter(Boolean).slice(0, 10),
      featured: Boolean(data.featured),
      publicationStatus: data.publicationStatus,
      viewCount: Number(data.viewCount ?? 0),
      isDemo: Boolean(data.isDemo ?? false),
      updatedAt: serverTimestamp(),
    });

    if (existingId) {
      await updateDoc(doc(db, 'products', id), payload);
    } else {
      await setDoc(doc(db, 'products', id), { ...payload, createdAt: serverTimestamp() });
    }

    await logActivity({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: existingId ? 'Updated Product' : 'Created Product',
      targetType: 'products',
      targetId: id,
      details: `${data.name} (${data.sku})`,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteProduct(id: string, actor: { uid: string; email: string; role: string }): Promise<void> {
  const path = `products/${id}`;
  try {
    await deleteDoc(doc(db, 'products', id));
    await logActivity({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'Deleted Product',
      targetType: 'products',
      targetId: id,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adjustProductStock(params: {
  product: Product;
  type: 'restock' | 'sale' | 'adjustment';
  quantityChange: number;
  reason: string;
  actor: { uid: string; email: string; name: string; role: string };
}): Promise<number> {
  const prevStock = Number(params.product.stockQuantity ?? 0);
  const newStock = Math.max(0, prevStock + params.quantityChange);
  const threshold = Number(params.product.lowStockThreshold ?? 2);
  const newAvailability: Product['availabilityStatus'] = params.product.isMadeToOrder
    ? 'Made to Order'
    : newStock === 0
    ? 'Out of Stock'
    : newStock <= threshold
    ? 'Low Stock'
    : 'In Stock';

  const movementId = genDocId('inv');
  try {
    await updateDoc(doc(db, 'products', params.product.id), {
      stockQuantity: newStock,
      availabilityStatus: newAvailability,
      updatedAt: serverTimestamp(),
    });

    await setDoc(
      doc(db, 'inventoryMovements', movementId),
      stripUndefined({
        productId: params.product.id,
        productName: clampStr(params.product.name, 160),
        sku: clampStr(params.product.sku, 64),
        type: params.type,
        quantityChange: params.quantityChange,
        previousStock: prevStock,
        newStock,
        reason: clampStr(params.reason, 400) || 'Manual stock adjustment',
        performedByUid: params.actor.uid,
        performedByName: clampStr(params.actor.name, 120),
        createdAt: serverTimestamp(),
      })
    );

    if (!params.product.isMadeToOrder && newStock <= threshold) {
      await createNotification({
        recipientRole: 'ADMIN',
        title: `Low Stock Alert: ${params.product.name}`,
        message: `SKU ${params.product.sku} is now at ${newStock} unit(s) (${newAvailability}).`,
        type: 'inventory',
        link: '/admin/inventory',
      });
    }

    await logActivity({
      actorUid: params.actor.uid,
      actorEmail: params.actor.email,
      actorRole: params.actor.role,
      action: `Stock ${params.type}: ${params.product.sku}`,
      targetType: 'products',
      targetId: params.product.id,
      details: `${prevStock} -> ${newStock} (${params.reason})`,
    });
    return newStock;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `products/${params.product.id}`);
  }
}

export async function fetchInventoryMovements(): Promise<InventoryMovement[]> {
  try {
    const q = query(collection(db, 'inventoryMovements'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return mapDocs<InventoryMovement>(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'inventoryMovements');
  }
}

// ==================== SERVICE CRUD ====================

export async function saveService(
  data: Omit<InteriorService, 'id' | 'createdAt' | 'updatedAt'>,
  actor: { uid: string; email: string; role: string },
  existingId?: string
): Promise<string> {
  const id = existingId || genDocId('svc');
  const path = `services/${id}`;
  try {
    const payload = stripUndefined({
      name: clampStr(data.name, 160) || 'Service',
      slug: clampStr(data.slug || slugify(data.name), 180) || id,
      category: clampStr(data.category, 100) || 'Interior Design Consultation',
      description: clampStr(data.description, 3000) || 'Interior design service.',
      coverImage: clampStr(data.coverImage, 1000),
      inclusions: (data.inclusions || []).filter(Boolean).slice(0, 20),
      startingPrice:
        data.startingPrice !== null && data.startingPrice !== undefined && !Number.isNaN(Number(data.startingPrice))
          ? Number(data.startingPrice)
          : null,
      availabilityStatus: data.availabilityStatus,
      featured: Boolean(data.featured),
      publicationStatus: data.publicationStatus,
      requestCount: Number(data.requestCount ?? 0),
      isDemo: Boolean(data.isDemo ?? false),
      updatedAt: serverTimestamp(),
    });
    if (existingId) {
      await updateDoc(doc(db, 'services', id), payload);
    } else {
      await setDoc(doc(db, 'services', id), { ...payload, createdAt: serverTimestamp() });
    }
    await logActivity({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: existingId ? 'Updated Service' : 'Created Service',
      targetType: 'services',
      targetId: id,
      details: data.name,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteService(id: string, actor: { uid: string; email: string; role: string }): Promise<void> {
  const path = `services/${id}`;
  try {
    await deleteDoc(doc(db, 'services', id));
    await logActivity({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'Deleted Service',
      targetType: 'services',
      targetId: id,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== PORTFOLIO CRUD ====================

export async function savePortfolioItem(
  data: Omit<PortfolioItem, 'id' | 'createdAt' | 'updatedAt'>,
  actor: { uid: string; email: string; role: string },
  existingId?: string
): Promise<string> {
  const id = existingId || genDocId('port');
  const path = `portfolioItems/${id}`;
  try {
    const payload = stripUndefined({
      title: clampStr(data.title, 160) || 'Project Showcase',
      category: clampStr(data.category, 100) || 'Living Room Interior Design',
      description: clampStr(data.description, 4000) || 'Interior design project.',
      status: data.status,
      location: clampStr(data.location, 200),
      showLocation: Boolean(data.showLocation),
      completionDate: clampStr(data.completionDate, 40),
      beforeImage: clampStr(data.beforeImage, 1000),
      afterImage: clampStr(data.afterImage, 1000),
      galleryImages: (data.galleryImages || []).filter(Boolean).slice(0, 12),
      featured: Boolean(data.featured),
      publicationStatus: data.publicationStatus,
      isDemo: Boolean(data.isDemo ?? false),
      updatedAt: serverTimestamp(),
    });
    if (existingId) {
      await updateDoc(doc(db, 'portfolioItems', id), payload);
    } else {
      await setDoc(doc(db, 'portfolioItems', id), { ...payload, createdAt: serverTimestamp() });
    }
    await logActivity({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: existingId ? 'Updated Portfolio Project' : 'Created Portfolio Project',
      targetType: 'portfolioItems',
      targetId: id,
      details: data.title,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deletePortfolioItem(id: string, actor: { uid: string; email: string; role: string }): Promise<void> {
  const path = `portfolioItems/${id}`;
  try {
    await deleteDoc(doc(db, 'portfolioItems', id));
    await logActivity({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'Deleted Portfolio Project',
      targetType: 'portfolioItems',
      targetId: id,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== INQUIRY & LEAD MANAGEMENT ====================

export async function submitInquiry(params: {
  customerId?: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  inquiryType: InquiryType;
  relatedItemId?: string | null;
  relatedItemName?: string | null;
  message: string;
}): Promise<{ id: string; referenceNumber: string }> {
  const id = genDocId('inq');
  const referenceNumber = generateReferenceNumber('INQ');
  const path = `inquiries/${id}`;
  try {
    await setDoc(
      doc(db, 'inquiries', id),
      stripUndefined({
        referenceNumber,
        customerId: params.customerId || undefined,
        customerName: clampStr(params.customerName, 120) || 'Customer',
        customerEmail: clampStr(params.customerEmail, 254) || '',
        customerPhone: clampStr(params.customerPhone, 40) || '',
        inquiryType: params.inquiryType,
        relatedItemId: clampStr(params.relatedItemId, 128),
        relatedItemName: clampStr(params.relatedItemName, 160),
        message: clampStr(params.message, 3000) || '',
        leadStatus: 'New Lead' as LeadStatus,
        interactionHistory: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    await createNotification({
      recipientRole: 'ADMIN',
      title: `New ${params.inquiryType} Inquiry (${referenceNumber})`,
      message: `${params.customerName} sent an inquiry${params.relatedItemName ? ` regarding ${params.relatedItemName}` : ''}.`,
      type: 'inquiry',
      link: '/admin/inquiries',
    });

    if (params.customerId) {
      await createNotification({
        recipientRole: 'CUSTOMER',
        recipientUid: params.customerId,
        title: `Inquiry Received (${referenceNumber})`,
        message: `Thank you for contacting MJ Golden Home's. Our team will respond shortly.`,
        type: 'inquiry',
        link: '/account',
      });
    }

    return { id, referenceNumber };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchAllInquiries(): Promise<Inquiry[]> {
  try {
    const q = query(collection(db, 'inquiries'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return mapDocs<Inquiry>(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'inquiries');
  }
}

export async function fetchCustomerInquiries(uid: string): Promise<Inquiry[]> {
  try {
    const q = query(collection(db, 'inquiries'), where('customerId', '==', uid));
    const snap = await getDocs(q);
    return mapDocs<Inquiry>(snap).sort(
      (a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'inquiries');
  }
}

export async function updateInquiryLead(
  id: string,
  updates: Partial<Pick<Inquiry, 'leadStatus' | 'assignedStaffId' | 'assignedStaffName' | 'followUpDate' | 'internalNotes' | 'interactionHistory'>>,
  actor: { uid: string; email: string; role: string }
): Promise<void> {
  const path = `inquiries/${id}`;
  try {
    await updateDoc(
      doc(db, 'inquiries', id),
      stripUndefined({
        ...updates,
        internalNotes: updates.internalNotes !== undefined ? clampStr(updates.internalNotes, 3000) : undefined,
        updatedAt: serverTimestamp(),
      })
    );
    await logActivity({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'Updated Inquiry Lead',
      targetType: 'inquiries',
      targetId: id,
      details: updates.leadStatus ? `Status: ${updates.leadStatus}` : 'Updated lead details',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ==================== QUOTATION MANAGEMENT ====================

export async function submitQuotationRequest(params: {
  customerId?: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  preferredContact: ContactMethod;
  itemType: 'Product' | 'Service' | 'Custom';
  productId?: string | null;
  productName?: string | null;
  serviceId?: string | null;
  serviceName?: string | null;
  quantity: number;
  preferredMaterial?: string;
  preferredDimensions?: string;
  designPreferences?: string;
  budgetRange?: string;
  projectDescription: string;
  referenceImageUrls?: string[];
}): Promise<{ id: string; referenceNumber: string }> {
  const id = genDocId('qt');
  const referenceNumber = generateReferenceNumber('QT');
  const path = `quotations/${id}`;
  try {
    await setDoc(
      doc(db, 'quotations', id),
      stripUndefined({
        referenceNumber,
        customerId: params.customerId || undefined,
        customerName: clampStr(params.customerName, 120) || 'Customer',
        customerEmail: clampStr(params.customerEmail, 254) || '',
        customerPhone: clampStr(params.customerPhone, 40) || '',
        preferredContact: params.preferredContact,
        itemType: params.itemType,
        productId: clampStr(params.productId, 128),
        productName: clampStr(params.productName, 160),
        serviceId: clampStr(params.serviceId, 128),
        serviceName: clampStr(params.serviceName, 160),
        quantity: Math.max(1, Number(params.quantity || 1)),
        preferredMaterial: clampStr(params.preferredMaterial, 200),
        preferredDimensions: clampStr(params.preferredDimensions, 200),
        designPreferences: clampStr(params.designPreferences, 1000),
        budgetRange: clampStr(params.budgetRange, 120),
        projectDescription: clampStr(params.projectDescription, 3000) || '',
        referenceImageUrls: (params.referenceImageUrls || []).filter(Boolean).slice(0, 6),
        status: 'Pending' as QuotationStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Also capture in centralized inquiries CRM
    await submitInquiry({
      customerId: params.customerId,
      customerName: params.customerName,
      customerEmail: params.customerEmail,
      customerPhone: params.customerPhone,
      inquiryType: 'Quotation',
      relatedItemId: params.productId || params.serviceId,
      relatedItemName: params.productName || params.serviceName || `${params.itemType} Quotation (${referenceNumber})`,
      message: `[Quotation ${referenceNumber}] ${params.projectDescription}`,
    });

    await createNotification({
      recipientRole: 'ADMIN',
      title: `New Quotation Request (${referenceNumber})`,
      message: `${params.customerName} requested a quotation for ${params.productName || params.serviceName || params.itemType}.`,
      type: 'quotation',
      link: '/admin/quotations',
    });

    return { id, referenceNumber };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchAllQuotations(): Promise<Quotation[]> {
  try {
    const q = query(collection(db, 'quotations'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return mapDocs<Quotation>(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'quotations');
  }
}

export async function fetchCustomerQuotations(uid: string): Promise<Quotation[]> {
  try {
    const q = query(collection(db, 'quotations'), where('customerId', '==', uid));
    const snap = await getDocs(q);
    return mapDocs<Quotation>(snap).sort(
      (a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'quotations');
  }
}

export async function saveAdminQuotation(params: {
  quotation: Quotation;
  items: QuotationLineItem[];
  laborCost: number;
  additionalCharges: number;
  discount: number;
  validityDate: string;
  termsAndConditions: string;
  adminNotes: string;
  status: QuotationStatus;
  actor: { uid: string; email: string; role: string };
}): Promise<void> {
  const path = `quotations/${params.quotation.id}`;
  const subtotal = params.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const totalAmount = Math.max(0, subtotal + params.laborCost + params.additionalCharges - params.discount);
  try {
    await updateDoc(
      doc(db, 'quotations', params.quotation.id),
      stripUndefined({
        items: params.items.slice(0, 50),
        subtotal,
        laborCost: params.laborCost,
        additionalCharges: params.additionalCharges,
        discount: params.discount,
        totalAmount,
        validityDate: clampStr(params.validityDate, 40),
        termsAndConditions: clampStr(params.termsAndConditions, 3000),
        adminNotes: clampStr(params.adminNotes, 2000),
        status: params.status,
        updatedAt: serverTimestamp(),
      })
    );

    if (params.status === 'Sent' && params.quotation.customerId) {
      await createNotification({
        recipientRole: 'CUSTOMER',
        recipientUid: params.quotation.customerId,
        title: `Quotation Ready (${params.quotation.referenceNumber})`,
        message: `Your formal quotation is ready to review in your account portal. Total: ₱${totalAmount.toLocaleString('en-PH')}.`,
        type: 'quotation',
        link: '/account',
      });
    }

    await logActivity({
      actorUid: params.actor.uid,
      actorEmail: params.actor.email,
      actorRole: params.actor.role,
      action: `Quotation ${params.status}: ${params.quotation.referenceNumber}`,
      targetType: 'quotations',
      targetId: params.quotation.id,
      details: `Total PHP ${totalAmount.toLocaleString('en-PH')}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function respondToQuotationAsCustomer(
  quotation: Quotation,
  decision: 'Accepted' | 'Declined',
  note: string
): Promise<void> {
  const path = `quotations/${quotation.id}`;
  try {
    await updateDoc(doc(db, 'quotations', quotation.id), {
      status: decision,
      customerDecisionNote: clampStr(note, 1000) || '',
      updatedAt: serverTimestamp(),
    });

    await createNotification({
      recipientRole: 'ADMIN',
      title: `Quotation ${decision}: ${quotation.referenceNumber}`,
      message: `${quotation.customerName} has ${decision.toLowerCase()} quotation ${quotation.referenceNumber}.`,
      type: 'quotation',
      link: '/admin/quotations',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function convertQuotationToProject(
  quotation: Quotation,
  details: { projectName: string; startDate: string; targetCompletionDate: string },
  actor: { uid: string; email: string; role: string }
): Promise<string> {
  const projectId = genDocId('prj');
  const projectRef = generateReferenceNumber('PRJ');
  try {
    await setDoc(
      doc(db, 'projects', projectId),
      stripUndefined({
        referenceNumber: projectRef,
        customerId: quotation.customerId || undefined,
        customerName: quotation.customerName,
        customerEmail: quotation.customerEmail,
        customerPhone: quotation.customerPhone,
        projectName: clampStr(details.projectName, 160) || quotation.productName || quotation.serviceName || 'Custom Project',
        description: clampStr(quotation.projectDescription, 3000),
        quotationId: quotation.id,
        quotationRef: quotation.referenceNumber,
        budget: Number(quotation.totalAmount ?? 0),
        startDate: clampStr(details.startDate, 30),
        targetCompletionDate: clampStr(details.targetCompletionDate, 30),
        status: 'Planning' as ProjectStatus,
        progressPercentage: 10,
        milestones: [
          { title: 'Quotation Approved & Scope Confirmed', dueDate: details.startDate, completed: true },
          { title: 'Material Procurement & Fabrication', dueDate: details.targetCompletionDate, completed: false },
          { title: 'Delivery, Installation & Turnover', dueDate: details.targetCompletionDate, completed: false },
        ],
        shareUpdatesWithCustomer: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    await updateDoc(doc(db, 'quotations', quotation.id), {
      status: 'Converted to Project',
      convertedProjectId: projectId,
      updatedAt: serverTimestamp(),
    });

    if (quotation.customerId) {
      await createNotification({
        recipientRole: 'CUSTOMER',
        recipientUid: quotation.customerId,
        title: `Project Created (${projectRef})`,
        message: `Your accepted quotation ${quotation.referenceNumber} has been converted into an active project.`,
        type: 'project',
        link: '/account',
      });
    }

    await logActivity({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: `Converted Quotation to Project (${projectRef})`,
      targetType: 'projects',
      targetId: projectId,
      details: `From ${quotation.referenceNumber}`,
    });

    return projectId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `projects/${projectId}`);
  }
}

// ==================== CONSULTATION BOOKINGS ====================

export async function submitBookingRequest(params: {
  customerId?: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  serviceId?: string | null;
  serviceName: string;
  preferredDate: string;
  preferredTime: string;
  requirements?: string;
  referenceImageUrls?: string[];
}): Promise<{ id: string; referenceNumber: string }> {
  const slotKey = buildSlotKey(params.preferredDate, params.preferredTime);
  const slotSnap = await getDoc(doc(db, 'bookedSlots', slotKey));
  if (slotSnap.exists()) {
    throw new Error('This consultation date and time slot is already confirmed for another client. Please choose a different time.');
  }

  const id = genDocId('bk');
  const referenceNumber = generateReferenceNumber('BK');
  const path = `bookings/${id}`;
  try {
    await setDoc(
      doc(db, 'bookings', id),
      stripUndefined({
        referenceNumber,
        customerId: params.customerId || undefined,
        customerName: clampStr(params.customerName, 120) || 'Customer',
        customerEmail: clampStr(params.customerEmail, 254) || '',
        customerPhone: clampStr(params.customerPhone, 40) || '',
        serviceId: clampStr(params.serviceId, 128),
        serviceName: clampStr(params.serviceName, 160) || 'Interior Design Consultation',
        preferredDate: params.preferredDate,
        preferredTime: params.preferredTime,
        requirements: clampStr(params.requirements, 2500),
        referenceImageUrls: (params.referenceImageUrls || []).filter(Boolean).slice(0, 6),
        status: 'Pending' as BookingStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    await submitInquiry({
      customerId: params.customerId,
      customerName: params.customerName,
      customerEmail: params.customerEmail,
      customerPhone: params.customerPhone,
      inquiryType: 'Consultation',
      relatedItemId: params.serviceId,
      relatedItemName: params.serviceName,
      message: `[Booking ${referenceNumber}] Requested for ${params.preferredDate} at ${params.preferredTime}. ${params.requirements || ''}`,
    });

    await createNotification({
      recipientRole: 'ADMIN',
      title: `New Consultation Booking (${referenceNumber})`,
      message: `${params.customerName} requested ${params.serviceName} on ${params.preferredDate} at ${params.preferredTime}.`,
      type: 'booking',
      link: '/admin/bookings',
    });

    return { id, referenceNumber };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchAllBookings(): Promise<Booking[]> {
  try {
    const q = query(collection(db, 'bookings'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return mapDocs<Booking>(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'bookings');
  }
}

export async function fetchCustomerBookings(uid: string): Promise<Booking[]> {
  try {
    const q = query(collection(db, 'bookings'), where('customerId', '==', uid));
    const snap = await getDocs(q);
    return mapDocs<Booking>(snap).sort(
      (a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'bookings');
  }
}

export async function updateBookingStatus(params: {
  booking: Booking;
  status: BookingStatus;
  rescheduledDate?: string | null;
  rescheduledTime?: string | null;
  internalNotes?: string;
  actor: { uid: string; email: string; role: string };
}): Promise<void> {
  const effectiveDate = params.rescheduledDate || params.booking.rescheduledDate || params.booking.preferredDate;
  const effectiveTime = params.rescheduledTime || params.booking.rescheduledTime || params.booking.preferredTime;
  const oldDate = params.booking.rescheduledDate || params.booking.preferredDate;
  const oldTime = params.booking.rescheduledTime || params.booking.preferredTime;
  const oldSlotKey = buildSlotKey(oldDate, oldTime);
  const newSlotKey = buildSlotKey(effectiveDate, effectiveTime);

  try {
    // Conflict prevention when confirming or rescheduling
    if (params.status === 'Confirmed' || params.status === 'Rescheduled') {
      const existingSlot = await getDoc(doc(db, 'bookedSlots', newSlotKey));
      if (existingSlot.exists() && existingSlot.data().bookingId !== params.booking.id) {
        throw new Error(
          `Double-booking prevented: ${effectiveDate} at ${effectiveTime} is already locked by another confirmed consultation.`
        );
      }
      if (oldSlotKey !== newSlotKey) {
        const prevSlot = await getDoc(doc(db, 'bookedSlots', oldSlotKey));
        if (prevSlot.exists() && prevSlot.data().bookingId === params.booking.id) {
          await deleteDoc(doc(db, 'bookedSlots', oldSlotKey));
        }
      }
      await setDoc(doc(db, 'bookedSlots', newSlotKey), {
        date: effectiveDate,
        time: effectiveTime,
        bookingId: params.booking.id,
        status: 'Confirmed',
        createdAt: serverTimestamp(),
      });
    } else if (params.status === 'Cancelled' || params.status === 'Rejected' || params.status === 'Completed') {
      const prevSlot = await getDoc(doc(db, 'bookedSlots', oldSlotKey));
      if (prevSlot.exists() && prevSlot.data().bookingId === params.booking.id) {
        await deleteDoc(doc(db, 'bookedSlots', oldSlotKey));
      }
    }

    await updateDoc(
      doc(db, 'bookings', params.booking.id),
      stripUndefined({
        status: params.status,
        rescheduledDate: params.rescheduledDate ?? params.booking.rescheduledDate ?? undefined,
        rescheduledTime: params.rescheduledTime ?? params.booking.rescheduledTime ?? undefined,
        internalNotes: params.internalNotes !== undefined ? clampStr(params.internalNotes, 2000) : undefined,
        updatedAt: serverTimestamp(),
      })
    );

    if (params.booking.customerId) {
      await createNotification({
        recipientRole: 'CUSTOMER',
        recipientUid: params.booking.customerId,
        title: `Consultation ${params.status} (${params.booking.referenceNumber})`,
        message:
          params.status === 'Rescheduled'
            ? `Your consultation has been rescheduled to ${effectiveDate} at ${effectiveTime}.`
            : `Your consultation status is now ${params.status}.`,
        type: 'booking',
        link: '/account',
      });
    }

    await logActivity({
      actorUid: params.actor.uid,
      actorEmail: params.actor.email,
      actorRole: params.actor.role,
      action: `Booking ${params.status}: ${params.booking.referenceNumber}`,
      targetType: 'bookings',
      targetId: params.booking.id,
      details: `${effectiveDate} ${effectiveTime}`,
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('Double-booking prevented')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `bookings/${params.booking.id}`);
  }
}

export async function cancelBookingAsCustomer(booking: Booking): Promise<void> {
  const path = `bookings/${booking.id}`;
  try {
    await updateDoc(doc(db, 'bookings', booking.id), {
      status: 'Cancelled',
      updatedAt: serverTimestamp(),
    });
    await createNotification({
      recipientRole: 'ADMIN',
      title: `Booking Cancelled by Customer (${booking.referenceNumber})`,
      message: `${booking.customerName} cancelled their consultation request for ${booking.preferredDate}.`,
      type: 'booking',
      link: '/admin/bookings',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ==================== PROJECTS ====================

export async function fetchAllProjects(): Promise<Project[]> {
  try {
    const q = query(collection(db, 'projects'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return mapDocs<Project>(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'projects');
  }
}

export async function fetchCustomerProjects(uid: string): Promise<Project[]> {
  try {
    const q = query(
      collection(db, 'projects'),
      where('customerId', '==', uid),
      where('shareUpdatesWithCustomer', '==', true)
    );
    const snap = await getDocs(q);
    return mapDocs<Project>(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'projects');
  }
}

export async function createDirectProject(
  data: Omit<Project, 'id' | 'referenceNumber' | 'createdAt' | 'updatedAt'>,
  actor: { uid: string; email: string; role: string }
): Promise<string> {
  const id = genDocId('prj');
  const referenceNumber = generateReferenceNumber('PRJ');
  try {
    await setDoc(
      doc(db, 'projects', id),
      stripUndefined({
        ...data,
        referenceNumber,
        projectName: clampStr(data.projectName, 160),
        customerName: clampStr(data.customerName, 120),
        description: clampStr(data.description, 3000),
        budget: Math.max(0, Number(data.budget || 0)),
        progressPercentage: Math.min(100, Math.max(0, Number(data.progressPercentage || 0))),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await logActivity({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: `Created Project (${referenceNumber})`,
      targetType: 'projects',
      targetId: id,
      details: data.projectName,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `projects/${id}`);
  }
}

export async function updateProject(
  project: Project,
  updates: Partial<Project>,
  actor: { uid: string; email: string; role: string }
): Promise<void> {
  const path = `projects/${project.id}`;
  try {
    await updateDoc(
      doc(db, 'projects', project.id),
      stripUndefined({
        status: updates.status ?? project.status,
        progressPercentage:
          updates.progressPercentage !== undefined
            ? Math.min(100, Math.max(0, Number(updates.progressPercentage)))
            : project.progressPercentage,
        milestones: updates.milestones ?? project.milestones,
        internalNotes: updates.internalNotes !== undefined ? clampStr(updates.internalNotes, 3000) : project.internalNotes,
        shareUpdatesWithCustomer:
          updates.shareUpdatesWithCustomer !== undefined
            ? Boolean(updates.shareUpdatesWithCustomer)
            : project.shareUpdatesWithCustomer,
        assignedStaffId: updates.assignedStaffId !== undefined ? updates.assignedStaffId : project.assignedStaffId,
        assignedStaffName: updates.assignedStaffName !== undefined ? updates.assignedStaffName : project.assignedStaffName,
        updatedAt: serverTimestamp(),
      })
    );

    if (project.customerId && (updates.shareUpdatesWithCustomer ?? project.shareUpdatesWithCustomer)) {
      await createNotification({
        recipientRole: 'CUSTOMER',
        recipientUid: project.customerId,
        title: `Project Update (${project.referenceNumber})`,
        message: `${project.projectName} is now ${updates.status ?? project.status} (${updates.progressPercentage ?? project.progressPercentage}% complete).`,
        type: 'project',
        link: '/account',
      });
    }

    await logActivity({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: `Updated Project (${project.referenceNumber})`,
      targetType: 'projects',
      targetId: project.id,
      details: `Status: ${updates.status ?? project.status} · ${updates.progressPercentage ?? project.progressPercentage}%`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ==================== FINANCIALS (OWNER & ADMIN ONLY) ====================

export async function fetchPayments(): Promise<PaymentRecord[]> {
  try {
    const q = query(collection(db, 'payments'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return mapDocs<PaymentRecord>(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'payments');
  }
}

export async function recordPayment(
  params: {
    quotationId?: string | null;
    projectId?: string | null;
    customerId?: string | null;
    customerName: string;
    amount: number;
    paymentMethod: PaymentMethod;
    paymentDate: string;
    notes?: string;
  },
  actor: { uid: string; email: string; name: string; role: string }
): Promise<string> {
  const id = genDocId('pay');
  const referenceNumber = generateReferenceNumber('PAY');
  try {
    await setDoc(
      doc(db, 'payments', id),
      stripUndefined({
        referenceNumber,
        quotationId: params.quotationId || undefined,
        projectId: params.projectId || undefined,
        customerId: params.customerId || undefined,
        customerName: clampStr(params.customerName, 120),
        amount: Number(params.amount),
        paymentMethod: params.paymentMethod,
        paymentDate: params.paymentDate,
        notes: clampStr(params.notes, 1000),
        recordedByUid: actor.uid,
        recordedByName: clampStr(actor.name, 120),
        createdAt: serverTimestamp(),
      })
    );
    await logActivity({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: `Recorded Payment (${referenceNumber})`,
      targetType: 'payments',
      targetId: id,
      details: `${params.customerName} — PHP ${params.amount.toLocaleString('en-PH')} (${params.paymentMethod})`,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `payments/${id}`);
  }
}

export async function fetchExpenses(): Promise<ExpenseRecord[]> {
  try {
    const q = query(collection(db, 'expenses'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return mapDocs<ExpenseRecord>(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'expenses');
  }
}

export async function recordExpense(
  params: {
    projectId?: string | null;
    projectName?: string | null;
    category: string;
    description: string;
    amount: number;
    expenseDate: string;
  },
  actor: { uid: string; email: string; name: string; role: string }
): Promise<string> {
  const id = genDocId('exp');
  try {
    await setDoc(
      doc(db, 'expenses', id),
      stripUndefined({
        projectId: params.projectId || undefined,
        projectName: clampStr(params.projectName, 160),
        category: clampStr(params.category, 80),
        description: clampStr(params.description, 500),
        amount: Number(params.amount),
        expenseDate: params.expenseDate,
        recordedByUid: actor.uid,
        recordedByName: clampStr(actor.name, 120),
        createdAt: serverTimestamp(),
      })
    );
    await logActivity({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: `Recorded Expense (${params.category})`,
      targetType: 'expenses',
      targetId: id,
      details: `PHP ${params.amount.toLocaleString('en-PH')} — ${params.description}`,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `expenses/${id}`);
  }
}

// ==================== USERS, STAFF, LOGS & TESTIMONIALS ====================

export async function fetchAllUsers(): Promise<UserRecord[]> {
  try {
    const snap = await getDocs(collection(db, 'users'));
    return mapDocs<UserRecord>(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function updateUserRole(
  targetUserId: string,
  role: UserRole,
  isActive: boolean,
  actor: { uid: string; email: string; role: string }
): Promise<void> {
  const path = `users/${targetUserId}`;
  try {
    await updateDoc(doc(db, 'users', targetUserId), {
      role,
      isActive,
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: `Updated User Role to ${role}`,
      targetType: 'users',
      targetId: targetUserId,
      details: `Active: ${isActive}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchActivityLogs(): Promise<ActivityLog[]> {
  try {
    const q = query(collection(db, 'activityLogs'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return mapDocs<ActivityLog>(snap);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'activityLogs');
  }
}

export async function saveTestimonial(
  data: Omit<Testimonial, 'id' | 'createdAt'>,
  actor: { uid: string; email: string; role: string },
  existingId?: string
): Promise<string> {
  const id = existingId || genDocId('test');
  const path = `testimonials/${id}`;
  try {
    const payload = stripUndefined({
      authorName: clampStr(data.authorName, 120),
      authorRole: clampStr(data.authorRole, 120),
      projectTitle: clampStr(data.projectTitle, 160),
      quote: clampStr(data.quote, 1000),
      isDemo: Boolean(data.isDemo),
      published: Boolean(data.published),
    });
    if (existingId) {
      await updateDoc(doc(db, 'testimonials', id), payload);
    } else {
      await setDoc(doc(db, 'testimonials', id), { ...payload, createdAt: serverTimestamp() });
    }
    await logActivity({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: existingId ? 'Updated Testimonial' : 'Created Testimonial',
      targetType: 'testimonials',
      targetId: id,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteTestimonial(id: string, actor: { uid: string; email: string; role: string }): Promise<void> {
  try {
    await deleteDoc(doc(db, 'testimonials', id));
    await logActivity({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'Deleted Testimonial',
      targetType: 'testimonials',
      targetId: id,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `testimonials/${id}`);
  }
}
