export const PRODUCT_CATEGORIES = [
  'Mobiles',
  'TVs',
  "AC's",
  'Refrigerators',
  'Washing Machines',
  'Fans',
  'Accessories',
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];
export type UserRole = 'Customer' | 'Seller' | 'Admin';

export const CATEGORY_IMAGES: Record<ProductCategory, string> = {
  Mobiles: '/images/galaxy-s25-ultra.jpg',
  TVs: '/images/smart-tv-55.jpg',
  "AC's": '/images/split-ac.jpg',
  Refrigerators: '/images/fridge-260.svg',
  'Washing Machines': '/images/washer-front-7kg.svg',
  Fans: '/images/bldc-ceiling-fan.svg',
  Accessories: '/images/headphones.jpg',
};

export interface Product {
  id: number;
  name: string;
  category: string;
  brand: string;
  price: number;
  originalPrice?: number | null;
  rating: number;
  reviewCount: number;
  stock: number;
  imageUrl?: string | null;
  description?: string | null;
  isFeatured: boolean;
  sellerId?: number | null;
  sellerName?: string | null;
  discountPercent: number;
}

export interface ProductRequest {
  name: string;
  category: string;
  brand: string;
  price: number;
  originalPrice?: number | null;
  rating: number;
  reviewCount: number;
  stock: number;
  imageUrl?: string | null;
  description?: string | null;
  isFeatured: boolean;
}

export interface CartItem {
  id: number;
  productId: number;
  productName: string;
  brand: string;
  category: string;
  unitPrice: number;
  originalPrice?: number | null;
  quantity: number;
  stock: number;
  imageUrl?: string | null;
  lineTotal: number;
  lineMrp: number;
}

export interface CartSummary {
  items: CartItem[];
  totalItems: number;
  totalMrp: number;
  totalAmount: number;
  productDiscount: number;
}

export interface OrderItem {
  id: number;
  productId: number | null;
  productName: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: number;
  customerName: string;
  shippingAddress?: string | null;
  couponCode?: string | null;
  discountAmount: number;
  totalAmount: number;
  status: string;
  createdAt: string;
  items: OrderItem[];
}

export interface OrderSummary {
  id: number;
  customerName: string;
  totalAmount: number;
  status: string;
  createdAt: string;
}

export interface CategoryStat {
  category: string;
  productCount: number;
  totalStock: number;
}

export interface DashboardSummary {
  totalProducts: number;
  totalStock: number;
  inventoryValue: number;
  cartItemCount: number;
  wishlistCount: number;
  totalOrders: number;
  totalUsers: number;
  totalSellers: number;
  totalRevenue: number;
  lowStockProducts: Product[];
  recentOrders: OrderSummary[];
  categoryStats: CategoryStat[];
}

export interface SellerSummary {
  totalProducts: number;
  totalStock: number;
  inventoryValue: number;
  lowStockCount: number;
  outOfStockCount: number;
  products: Product[];
}

export interface User {
  id: number;
  fullName: string;
  email: string;
  phone?: string | null;
  role: UserRole;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface RegisterRequest {
  fullName: string;
  email: string;
  phone?: string;
  role: 'Customer' | 'Seller';
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface UpdateProfileRequest {
  fullName: string;
  phone?: string;
}

export interface UserAddress {
  id: number;
  userId: number;
  label: string;
  recipientName: string;
  phone?: string | null;
  addressLine: string;
  city: string;
  pincode: string;
  isDefault: boolean;
  createdAt: string;
  formatted: string;
}

export interface AddressRequest {
  label: string;
  recipientName: string;
  phone?: string;
  addressLine: string;
  city: string;
  pincode: string;
  isDefault: boolean;
}

export interface ProductReview {
  id: number;
  productId: number;
  userId: number;
  userName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface ReviewRequest {
  rating: number;
  comment: string;
}
