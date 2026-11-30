import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'OWNER' | 'ADMIN' | 'STAFF' | 'CUSTOMER';

export type PublicationStatus = 'published' | 'draft' | 'archived';

export type ProductAvailability = 'In Stock' | 'Low Stock' | 'Made to Order' | 'Out of Stock';

export type ServiceAvailability = 'Available' | 'By Appointment' | 'Unavailable';

export type PortfolioStatus = 'Planning' | 'Ongoing' | 'Completed' | 'On Hold';

export type QuotationStatus =
  | 'Pending'
  | 'Under Review'
  | 'Preparing'
  | 'Sent'
  | 'Accepted'
  | 'Declined'
  | 'Expired'
  | 'Converted to Project';

export type BookingStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Rescheduled'
  | 'Completed'
  | 'Cancelled'
  | 'Rejected';

export type LeadStatus =
  | 'New Lead'
  | 'Contacted'
  | 'Interested'
  | 'Quotation Sent'
  | 'Negotiating'
  | 'Converted'
  | 'Not Interested'
  | 'Closed';

export type ProjectStatus =
  | 'Awaiting Start'
  | 'Planning'
  | 'In Progress'
  | 'On Hold'
  | 'Completed'
  | 'Cancelled';

export type InquiryType = 'Product' | 'Service' | 'Quotation' | 'Consultation' | 'General';

export type ContactMethod = 'Phone' | 'Email' | 'Messenger' | 'SMS';

export type PaymentMethod = 'Cash' | 'Bank Transfer' | 'GCash' | 'Check' | 'Other';

export interface UserRecord {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  phone?: string;
  address?: string;
  isActive: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ProductCategory {
  id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  displayOrder: number;
  isActive: boolean;
  isDemo?: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  sku: string;
  categoryId: string;
  categoryName: string;
  description: string;
  price?: number | null;
  discountedPrice?: number | null;
  hidePrice: boolean;
  stockQuantity?: number | null;
  isMadeToOrder: boolean;
  lowStockThreshold?: number | null;
  availabilityStatus: ProductAvailability;
  dimensions?: string;
  material?: string;
  colorOptions?: string[];
  customizationOptions?: string;
  images?: string[];
  featured: boolean;
  publicationStatus: PublicationStatus;
  viewCount?: number;
  isDemo?: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface InteriorService {
  id: string;
  name: string;
  slug: string;
  category: string;
  description: string;
  coverImage?: string;
  inclusions?: string[];
  startingPrice?: number | null;
  availabilityStatus: ServiceAvailability;
  featured: boolean;
  publicationStatus: PublicationStatus;
  requestCount?: number;
  isDemo?: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PortfolioItem {
  id: string;
  title: string;
  category: string;
  description: string;
  status: PortfolioStatus;
  location?: string;
  showLocation: boolean;
  completionDate?: string;
  beforeImage?: string;
  afterImage?: string;
  galleryImages?: string[];
  featured: boolean;
  publicationStatus: PublicationStatus;
  isDemo?: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface QuotationLineItem {
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface Quotation {
  id: string;
  referenceNumber: string;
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
  status: QuotationStatus;
  items?: QuotationLineItem[];
  subtotal?: number;
  laborCost?: number;
  additionalCharges?: number;
  discount?: number;
  totalAmount?: number;
  validityDate?: string;
  termsAndConditions?: string;
  adminNotes?: string;
  customerDecisionNote?: string;
  assignedStaffId?: string | null;
  assignedStaffName?: string | null;
  convertedProjectId?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Booking {
  id: string;
  referenceNumber: string;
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
  status: BookingStatus;
  rescheduledDate?: string | null;
  rescheduledTime?: string | null;
  internalNotes?: string;
  assignedStaffId?: string | null;
  assignedStaffName?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface BookedSlot {
  id: string;
  date: string;
  time: string;
  bookingId: string;
  status: 'Confirmed';
  createdAt?: Timestamp | null;
}

export interface InteractionEntry {
  date: string;
  actor: string;
  note: string;
}

export interface Inquiry {
  id: string;
  referenceNumber: string;
  customerId?: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  inquiryType: InquiryType;
  relatedItemId?: string | null;
  relatedItemName?: string | null;
  message: string;
  leadStatus: LeadStatus;
  assignedStaffId?: string | null;
  assignedStaffName?: string | null;
  followUpDate?: string | null;
  internalNotes?: string;
  interactionHistory?: InteractionEntry[];
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ProjectMilestone {
  title: string;
  dueDate: string;
  completed: boolean;
}

export interface Project {
  id: string;
  referenceNumber: string;
  customerId?: string | null;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  projectName: string;
  description?: string;
  quotationId?: string | null;
  quotationRef?: string | null;
  budget: number;
  startDate?: string;
  targetCompletionDate?: string;
  assignedStaffId?: string | null;
  assignedStaffName?: string | null;
  status: ProjectStatus;
  progressPercentage: number;
  milestones?: ProjectMilestone[];
  internalNotes?: string;
  shareUpdatesWithCustomer: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface InventoryMovement {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  type: 'restock' | 'sale' | 'adjustment';
  quantityChange: number;
  previousStock: number;
  newStock: number;
  reason: string;
  performedByUid: string;
  performedByName?: string;
  createdAt?: Timestamp | null;
}

export interface PaymentRecord {
  id: string;
  referenceNumber: string;
  quotationId?: string | null;
  projectId?: string | null;
  customerId?: string | null;
  customerName: string;
  amount: number;
  paymentMethod: PaymentMethod;
  paymentDate: string;
  notes?: string;
  recordedByUid: string;
  recordedByName?: string;
  createdAt?: Timestamp | null;
}

export interface ExpenseRecord {
  id: string;
  projectId?: string | null;
  projectName?: string | null;
  category: string;
  description: string;
  amount: number;
  expenseDate: string;
  recordedByUid: string;
  recordedByName?: string;
  createdAt?: Timestamp | null;
}

export interface AppNotification {
  id: string;
  recipientRole: 'ADMIN' | 'CUSTOMER';
  recipientUid?: string | null;
  title: string;
  message: string;
  type: 'inquiry' | 'quotation' | 'booking' | 'project' | 'inventory' | 'system';
  link?: string;
  isRead: boolean;
  createdAt?: Timestamp | null;
}

export interface BusinessSettings {
  businessName: string;
  tagline: string;
  logoUrl?: string;
  phone: string;
  email?: string;
  address?: string;
  operatingHours?: string;
  facebookUrl?: string;
  messengerUrl?: string;
  instagramUrl?: string;
  currency: string;
  timezone: string;
  quotationValidityDays?: number;
  requireLoginForRequests?: boolean;
  maintenanceMode?: boolean;
  promoBannerEnabled?: boolean;
  promoBannerText?: string;
  promoBannerLink?: string;
  aboutIntro?: string;
  aboutMission?: string;
  aboutVision?: string;
  aboutValues?: string[];
  availableTimeSlots?: string[];
  blockedDates?: string[];
  setupCompleted?: boolean;
  seoTitle?: string;
  seoDescription?: string;
  updatedAt?: Timestamp | null;
}

export interface ActivityLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId?: string;
  details?: string;
  createdAt?: Timestamp | null;
}

export interface Testimonial {
  id: string;
  authorName: string;
  authorRole?: string;
  projectTitle?: string;
  quote: string;
  isDemo: boolean;
  published: boolean;
  createdAt?: Timestamp | null;
}
