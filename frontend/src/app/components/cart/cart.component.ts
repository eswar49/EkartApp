import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CartSummary, UserAddress } from '../../models';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-cart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, FormsModule, RouterLink],
  template: `
    @if (loading()) {
      <div class="card empty">Loading your cart...</div>
    } @else if (!auth.isLoggedIn()) {
      <div class="card empty">
        <h2>Register or Sign In to Shop</h2>
        <p>Only registered members can add items to the cart and place orders.</p>
        <div style="display:flex;gap:0.65rem;justify-content:center;margin-top:0.75rem;">
          <a routerLink="/register" [queryParams]="{ returnUrl: '/cart' }" class="btn btn-orange">Register Now</a>
          <a routerLink="/login" [queryParams]="{ returnUrl: '/cart' }" class="btn btn-primary">Sign In</a>
        </div>
      </div>
    } @else if (cart().items.length === 0) {
      <div class="card empty">
        <h2>Your cart is empty!</h2>
        <p>Add items to it now and save big with coupon <strong>EKART10</strong>.</p>
        <a routerLink="/products" class="btn btn-primary">Shop Now</a>
      </div>
    } @else {
      <div class="cart-layout">
        <!-- Left: Items -->
        <section class="card items-panel">
          <div class="panel-head">
            <h1>Shopping Cart ({{ cart().totalItems }})</h1>
            <a routerLink="/products" class="continue-link">Continue Shopping</a>
          </div>

          @for (item of cart().items; track item.id) {
            <div class="cart-item">
              <a [routerLink]="['/products', item.productId]" class="item-img">
                <img [src]="item.imageUrl || '/images/wireless-mouse.jpg'" [alt]="item.productName" loading="lazy" />
              </a>
              <div class="item-details">
                <div class="brand">{{ item.brand }} &middot; {{ item.category }}</div>
                <a [routerLink]="['/products', item.productId]" class="item-name">{{ item.productName }}</a>
                <div class="price-row">
                  <strong>{{ item.lineTotal | currency: 'INR' : 'symbol' : '1.0-0' }}</strong>
                  @if (item.lineMrp > item.lineTotal) {
                    <span class="mrp-strike">{{ item.lineMrp | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
                  }
                  <span class="free-del">Free Delivery</span>
                </div>
                <div class="item-actions">
                  <div class="qty-control">
                    <button class="qty-btn" (click)="updateQty(item.id, item.quantity - 1)">-</button>
                    <span>{{ item.quantity }}</span>
                    <button
                      class="qty-btn"
                      [disabled]="item.quantity >= item.stock"
                      (click)="updateQty(item.id, item.quantity + 1)"
                    >
                      +
                    </button>
                  </div>
                  <button class="text-btn danger" (click)="remove(item.id)">REMOVE</button>
                </div>
              </div>
            </div>
          }
        </section>

        <!-- Right: Sticky Price Details & Checkout -->
        <aside class="checkout-col">
          <div class="card price-card">
            <h2>PRICE DETAILS</h2>
            <div class="line">
              <span>Price ({{ cart().totalItems }} items)</span>
              <span>{{ cart().totalMrp | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
            </div>
            <div class="line">
              <span>Discount on MRP</span>
              <span class="green">&minus;{{ cart().productDiscount | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
            </div>
            @if (couponDiscount() > 0) {
              <div class="line">
                <span>Coupon ({{ appliedCoupon() }})</span>
                <span class="green">&minus;{{ couponDiscount() | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
              </div>
            }
            <div class="line">
              <span>Delivery Charges</span>
              <span class="green">FREE</span>
            </div>
            <div class="line total">
              <strong>Total Amount</strong>
              <strong>{{ finalTotal() | currency: 'INR' : 'symbol' : '1.0-0' }}</strong>
            </div>
            @if (totalSavings() > 0) {
              <div class="savings-banner">
                You will save {{ totalSavings() | currency: 'INR' : 'symbol' : '1.0-0' }} on this order!
              </div>
            }

            <div class="coupon-box">
              <input
                type="text"
                [(ngModel)]="couponInput"
                name="coupon"
                placeholder="Coupon: EKART10 / SAVE500 / BIGSALE"
              />
              <button type="button" class="btn btn-secondary btn-sm" (click)="applyCoupon()">Apply</button>
            </div>
          </div>

          <form class="card delivery-card" (ngSubmit)="checkout()">
            <div class="del-head">
              <h3>Delivery Details</h3>
              <a routerLink="/profile" class="manage-addr-link">+ Manage Addresses</a>
            </div>

            @if (savedAddresses().length > 0) {
              <div class="saved-addrs">
                <div class="saved-title">Pick a saved address:</div>
                @for (addr of savedAddresses(); track addr.id) {
                  <label class="saved-addr-opt" [class.selected]="selectedAddressId() === addr.id">
                    <input
                      type="radio"
                      name="savedAddr"
                      [checked]="selectedAddressId() === addr.id"
                      (change)="pickAddress(addr)"
                    />
                    <div>
                      <strong>{{ addr.label }} &middot; {{ addr.recipientName }}</strong>
                      <div class="addr-sub">{{ addr.addressLine }}, {{ addr.city }} - {{ addr.pincode }}</div>
                    </div>
                  </label>
                }
                <label class="saved-addr-opt" [class.selected]="selectedAddressId() === null">
                  <input
                    type="radio"
                    name="savedAddr"
                    [checked]="selectedAddressId() === null"
                    (change)="selectedAddressId.set(null)"
                  />
                  <div><strong>Enter a different address</strong></div>
                </label>
              </div>
            }

            <label>
              <span>Customer Name</span>
              <input type="text" [(ngModel)]="customerName" name="customerName" placeholder="Full name" required maxlength="100" />
            </label>
            <label>
              <span>Shipping Address</span>
              <textarea
                [(ngModel)]="shippingAddress"
                name="shippingAddress"
                rows="2"
                placeholder="Flat, street, city, pincode"
                maxlength="250"
              ></textarea>
            </label>
            <button type="submit" class="btn btn-orange place-btn" [disabled]="placing()">
              {{ placing() ? 'PLACING ORDER...' : 'PLACE ORDER' }}
            </button>
          </form>
        </aside>
      </div>
    }
  `,
  styles: `
    .cart-layout {
      display: grid;
      grid-template-columns: 1fr 370px;
      gap: 1rem;
      align-items: start;
    }
    .items-panel { padding: 0; overflow: hidden; }
    .panel-head {
      padding: 1rem 1.25rem;
      border-bottom: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    h1 { margin: 0; font-size: 1.2rem; }
    .continue-link { color: var(--fk-blue); text-decoration: none; font-size: 0.86rem; font-weight: 600; }
    .cart-item {
      display: flex;
      gap: 1rem;
      padding: 1.1rem 1.25rem;
      border-bottom: 1px solid var(--border);
    }
    .cart-item:last-child { border-bottom: none; }
    .item-img {
      width: 108px;
      height: 108px;
      border-radius: 6px;
      overflow: hidden;
      background: #f4f6fa;
      flex-shrink: 0;
    }
    .item-img img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .item-details { display: flex; flex-direction: column; gap: 0.3rem; flex: 1; }
    .brand { font-size: 0.72rem; font-weight: 700; color: var(--subtle); text-transform: uppercase; }
    .item-name { font-size: 0.98rem; font-weight: 600; text-decoration: none; }
    .item-name:hover { color: var(--fk-blue); }
    .price-row { display: flex; align-items: baseline; gap: 0.55rem; flex-wrap: wrap; }
    .price-row strong { font-size: 1.12rem; }
    .free-del { font-size: 0.78rem; color: var(--fk-green); font-weight: 600; }
    .item-actions { display: flex; align-items: center; gap: 1.25rem; margin-top: 0.55rem; }
    .qty-control { display: inline-flex; align-items: center; gap: 0.55rem; }
    .qty-btn {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      border: 1px solid #cbd5e1;
      background: #fff;
      cursor: pointer;
      font-weight: 700;
    }
    .qty-btn:disabled { opacity: 0.45; cursor: not-allowed; }
    .text-btn {
      background: none;
      border: none;
      font-weight: 700;
      font-size: 0.82rem;
      cursor: pointer;
    }
    .text-btn.danger:hover { color: var(--danger); }
    .checkout-col { display: flex; flex-direction: column; gap: 0.9rem; position: sticky; top: 72px; }
    .price-card, .delivery-card { padding: 1.15rem; }
    .price-card h2 {
      margin: 0 0 0.85rem;
      font-size: 0.88rem;
      color: var(--subtle);
      letter-spacing: 0.04em;
      padding-bottom: 0.65rem;
      border-bottom: 1px solid var(--border);
    }
    .line {
      display: flex;
      justify-content: space-between;
      font-size: 0.92rem;
      margin-bottom: 0.65rem;
    }
    .line.total {
      border-top: 1px dashed #cbd5e1;
      border-bottom: 1px dashed #cbd5e1;
      padding: 0.75rem 0;
      margin: 0.75rem 0;
      font-size: 1.08rem;
    }
    .green { color: var(--fk-green); font-weight: 600; }
    .savings-banner {
      color: var(--fk-green);
      font-weight: 700;
      font-size: 0.88rem;
      margin-bottom: 0.85rem;
    }
    .coupon-box { display: flex; gap: 0.45rem; }
    .delivery-card { display: flex; flex-direction: column; gap: 0.7rem; }
    .del-head { display: flex; justify-content: space-between; align-items: center; }
    .manage-addr-link { font-size: 0.78rem; font-weight: 700; color: var(--fk-blue); text-decoration: none; }
    .saved-addrs { display: flex; flex-direction: column; gap: 0.45rem; }
    .saved-title { font-size: 0.76rem; font-weight: 700; text-transform: uppercase; color: var(--subtle); }
    .saved-addr-opt { display: flex !important; flex-direction: row !important; align-items: flex-start; gap: 0.5rem; padding: 0.55rem 0.65rem; border: 1px solid var(--border); border-radius: 6px; cursor: pointer; font-size: 0.82rem; color: var(--text) !important; }
    .saved-addr-opt.selected { border-color: var(--fk-blue); background: #f0fdfa; }
    .addr-sub { font-size: 0.76rem; color: var(--subtle); font-weight: 400; }
    .delivery-card h3 { margin: 0; font-size: 1rem; }
    .delivery-card label {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      font-size: 0.82rem;
      font-weight: 600;
      color: var(--muted);
    }
    .place-btn { width: 100%; padding: 0.78rem; font-size: 0.95rem; letter-spacing: 0.02em; }
    .empty { padding: 3rem; text-align: center; color: var(--muted); }
    @media (max-width: 900px) {
      .cart-layout { grid-template-columns: 1fr; }
      .checkout-col { position: static; }
    }
  `,
})
export class CartComponent implements OnInit {
  private readonly api = inject(ApiService);
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly cart = signal<CartSummary>({
    items: [],
    totalItems: 0,
    totalMrp: 0,
    totalAmount: 0,
    productDiscount: 0,
  });
  readonly loading = signal(true);
  readonly placing = signal(false);
  readonly appliedCoupon = signal('');
  readonly savedAddresses = signal<UserAddress[]>([]);
  readonly selectedAddressId = signal<number | null>(null);

  couponInput = '';
  customerName = '';
  shippingAddress = '';

  readonly couponDiscount = computed(() => {
    const subtotal = this.cart().totalAmount;
    const code = this.appliedCoupon();
    if (code === 'EKART10') return Math.round(subtotal * 0.1);
    if (code === 'SAVE500' && subtotal >= 5000) return 500;
    if (code === 'BIGSALE' && subtotal >= 20000) return Math.round(subtotal * 0.15);
    return 0;
  });

  readonly finalTotal = computed(() => Math.max(0, this.cart().totalAmount - this.couponDiscount()));
  readonly totalSavings = computed(() => this.cart().productDiscount + this.couponDiscount());

  ngOnInit(): void {
    if (this.auth.isLoggedIn()) {
      this.customerName = this.auth.currentUser()?.fullName ?? '';
      this.loadCart();
      this.api.getAddresses().subscribe({
        next: (list) => {
          this.savedAddresses.set(list);
          const def = list.find((a) => a.isDefault) ?? list[0];
          if (def) this.pickAddress(def);
        },
        error: () => {},
      });
    } else {
      this.loading.set(false);
    }
  }

  pickAddress(addr: UserAddress): void {
    this.selectedAddressId.set(addr.id);
    this.customerName = addr.recipientName;
    this.shippingAddress = addr.formatted;
  }

  loadCart(): void {
    this.loading.set(true);
    this.api.getCart().subscribe({
      next: (data) => {
        this.cart.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.api.showToast('Failed to load cart.', 'error');
      },
    });
  }

  applyCoupon(): void {
    const code = this.couponInput.trim().toUpperCase();
    const subtotal = this.cart().totalAmount;
    if (code === 'EKART10') {
      this.appliedCoupon.set(code);
      this.api.showToast('Coupon EKART10 applied (10% off)!');
    } else if (code === 'SAVE500' && subtotal >= 5000) {
      this.appliedCoupon.set(code);
      this.api.showToast('Coupon SAVE500 applied (₹500 off)!');
    } else if (code === 'BIGSALE' && subtotal >= 20000) {
      this.appliedCoupon.set(code);
      this.api.showToast('Coupon BIGSALE applied (15% off)!');
    } else {
      this.appliedCoupon.set('');
      this.api.showToast('Invalid coupon or minimum order not met.', 'error');
    }
  }

  updateQty(id: number, quantity: number): void {
    this.api.updateCartItem(id, quantity).subscribe({
      next: (data) => this.cart.set(data),
      error: (err) => this.api.showToast(err?.error?.message || 'Could not update quantity.', 'error'),
    });
  }

  remove(id: number): void {
    this.api.removeCartItem(id).subscribe({
      next: (data) => {
        this.cart.set(data);
        this.api.showToast('Item removed from cart.');
      },
    });
  }

  checkout(): void {
    if (!this.auth.requireMember('Only registered members can buy products. Please register to place your order.')) {
      return;
    }
    const name = this.customerName.trim();
    if (!name) {
      this.api.showToast('Please enter customer name.', 'error');
      return;
    }
    this.placing.set(true);
    this.api
      .placeOrder({
        customerName: name,
        shippingAddress: this.shippingAddress.trim() || undefined,
        couponCode: this.appliedCoupon() || undefined,
      })
      .subscribe({
        next: (order) => {
          this.placing.set(false);
          this.api.showToast(`Order #${order.id} confirmed!`);
          this.router.navigate(['/orders']);
        },
        error: (err) => {
          this.placing.set(false);
          this.api.showToast(err?.error?.message || 'Failed to place order.', 'error');
        },
      });
  }
}
