import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, of, tap } from 'rxjs';
import {
  AddressRequest,
  CartSummary,
  DashboardSummary,
  Order,
  Product,
  ProductRequest,
  ProductReview,
  ReviewRequest,
  SellerSummary,
  UpdateProfileRequest,
  User,
  UserAddress,
  UserRole,
} from '../models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = 'http://localhost:5109/api';

  readonly cartCount = signal(0);
  readonly products = signal<Product[] | null>(null);
  readonly wishlistIds = signal<Set<number>>(new Set());
  readonly wishlistCount = computed(() => this.wishlistIds().size);
  readonly dashboard = signal<DashboardSummary | null>(null);
  readonly toast = signal<{ text: string; type: 'success' | 'error' } | null>(null);
  private toastTimer?: ReturnType<typeof setTimeout>;

  showToast(text: string, type: 'success' | 'error' = 'success'): void {
    this.toast.set({ text, type });
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toast.set(null), 2800);
  }

  private invalidateLocalCache(): void {
    this.products.set(null);
    this.dashboard.set(null);
  }

  isWishlisted(productId: number): boolean {
    return this.wishlistIds().has(productId);
  }

  // Admin Dashboard & Management
  getDashboard(forceRefresh = false): Observable<DashboardSummary> {
    const cached = this.dashboard();
    if (!forceRefresh && cached) return of(cached);
    return this.http.get<DashboardSummary>(`${this.baseUrl}/dashboard`).pipe(
      tap((data) => {
        this.dashboard.set(data);
        this.cartCount.set(data.cartItemCount);
      })
    );
  }

  getAdminUsers(): Observable<User[]> {
    return this.http.get<User[]>(`${this.baseUrl}/admin/users`);
  }

  updateUserRole(userId: number, role: UserRole): Observable<void> {
    return this.http
      .put<void>(`${this.baseUrl}/admin/users/${userId}/role`, { role })
      .pipe(tap(() => this.dashboard.set(null)));
  }

  getAdminOrders(): Observable<Order[]> {
    return this.http.get<Order[]>(`${this.baseUrl}/admin/orders`);
  }

  updateOrderStatus(orderId: number, status: string): Observable<void> {
    return this.http
      .put<void>(`${this.baseUrl}/admin/orders/${orderId}/status`, { status })
      .pipe(tap(() => this.dashboard.set(null)));
  }

  getAdminProducts(): Observable<Product[]> {
    return this.http.get<Product[]>(`${this.baseUrl}/admin/products`);
  }

  // Seller Hub
  getSellerSummary(): Observable<SellerSummary> {
    return this.http.get<SellerSummary>(`${this.baseUrl}/seller/summary`);
  }

  getSellerProducts(): Observable<Product[]> {
    return this.http.get<Product[]>(`${this.baseUrl}/seller/products`);
  }

  // Products
  getProducts(forceRefresh = false): Observable<Product[]> {
    const cached = this.products();
    if (!forceRefresh && cached) return of(cached);
    return this.http
      .get<Product[]>(`${this.baseUrl}/products`)
      .pipe(tap((list) => this.products.set(list)));
  }

  getProductById(id: number): Observable<Product> {
    const cached = this.products()?.find((p) => p.id === id);
    if (cached) return of(cached);
    return this.http.get<Product>(`${this.baseUrl}/products/${id}`);
  }

  createProduct(product: ProductRequest): Observable<Product> {
    return this.http
      .post<Product>(`${this.baseUrl}/products`, product)
      .pipe(tap(() => this.invalidateLocalCache()));
  }

  updateProduct(id: number, product: ProductRequest): Observable<void> {
    return this.http
      .put<void>(`${this.baseUrl}/products/${id}`, product)
      .pipe(tap(() => this.invalidateLocalCache()));
  }

  deleteProduct(id: number): Observable<void> {
    return this.http
      .delete<void>(`${this.baseUrl}/products/${id}`)
      .pipe(tap(() => this.invalidateLocalCache()));
  }

  // Wishlist
  getWishlist(): Observable<Product[]> {
    return this.http
      .get<Product[]>(`${this.baseUrl}/wishlist`)
      .pipe(tap((items) => this.wishlistIds.set(new Set(items.map((i) => i.id)))));
  }

  toggleWishlist(productId: number): Observable<{ productId: number; inWishlist: boolean }> {
    return this.http
      .post<{ productId: number; inWishlist: boolean }>(`${this.baseUrl}/wishlist/${productId}`, {})
      .pipe(
        tap((res) => {
          const next = new Set(this.wishlistIds());
          if (res.inWishlist) next.add(productId);
          else next.delete(productId);
          this.wishlistIds.set(next);
          this.dashboard.set(null);
        })
      );
  }

  // Cart
  getCart(): Observable<CartSummary> {
    return this.http
      .get<CartSummary>(`${this.baseUrl}/cart`)
      .pipe(tap((cart) => this.cartCount.set(cart.totalItems)));
  }

  addToCart(productId: number, quantity = 1): Observable<CartSummary> {
    return this.http.post<CartSummary>(`${this.baseUrl}/cart`, { productId, quantity }).pipe(
      tap((cart) => {
        this.cartCount.set(cart.totalItems);
        this.dashboard.set(null);
      })
    );
  }

  updateCartItem(cartItemId: number, quantity: number): Observable<CartSummary> {
    return this.http.put<CartSummary>(`${this.baseUrl}/cart/${cartItemId}`, { quantity }).pipe(
      tap((cart) => {
        this.cartCount.set(cart.totalItems);
        this.dashboard.set(null);
      })
    );
  }

  removeCartItem(cartItemId: number): Observable<CartSummary> {
    return this.http.delete<CartSummary>(`${this.baseUrl}/cart/${cartItemId}`).pipe(
      tap((cart) => {
        this.cartCount.set(cart.totalItems);
        this.dashboard.set(null);
      })
    );
  }

  // Orders
  getOrders(): Observable<Order[]> {
    return this.http.get<Order[]>(`${this.baseUrl}/orders`);
  }

  placeOrder(payload: {
    customerName: string;
    shippingAddress?: string;
    couponCode?: string;
  }): Observable<Order> {
    return this.http.post<Order>(`${this.baseUrl}/orders`, payload).pipe(
      tap(() => {
        this.cartCount.set(0);
        this.invalidateLocalCache();
      })
    );
  }

  // Profile & Saved Addresses
  updateProfile(payload: UpdateProfileRequest): Observable<User> {
    return this.http.put<User>(`${this.baseUrl}/profile`, payload);
  }

  getAddresses(): Observable<UserAddress[]> {
    return this.http.get<UserAddress[]>(`${this.baseUrl}/profile/addresses`);
  }

  addAddress(payload: AddressRequest): Observable<UserAddress> {
    return this.http.post<UserAddress>(`${this.baseUrl}/profile/addresses`, payload);
  }

  updateAddress(id: number, payload: AddressRequest): Observable<void> {
    return this.http.put<void>(`${this.baseUrl}/profile/addresses/${id}`, payload);
  }

  setDefaultAddress(id: number): Observable<void> {
    return this.http.put<void>(`${this.baseUrl}/profile/addresses/${id}/default`, {});
  }

  deleteAddress(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/profile/addresses/${id}`);
  }

  // Product Reviews
  getReviews(productId: number): Observable<ProductReview[]> {
    return this.http.get<ProductReview[]>(`${this.baseUrl}/products/${productId}/reviews`);
  }

  addReview(
    productId: number,
    payload: ReviewRequest
  ): Observable<{ review: ProductReview; rating: number; reviewCount: number }> {
    return this.http
      .post<{ review: ProductReview; rating: number; reviewCount: number }>(
        `${this.baseUrl}/products/${productId}/reviews`,
        payload
      )
      .pipe(tap(() => this.invalidateLocalCache()));
  }
}
