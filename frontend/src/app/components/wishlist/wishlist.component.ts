import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Product } from '../../models';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-wishlist',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, RouterLink],
  template: `
    <div class="card header-bar">
      <div>
        <h1>My Wishlist ({{ items().length }})</h1>
        <p class="subtitle">Products saved to your ShoppingDB wishlist.</p>
      </div>
      <a routerLink="/products" class="btn btn-primary btn-sm">Continue Shopping</a>
    </div>

    @if (loading()) {
      <div class="card empty">Loading wishlist...</div>
    } @else if (items().length === 0) {
      <div class="card empty">
        <p>Your wishlist is empty. Tap the heart icon on any product to save it here.</p>
        <a routerLink="/products" class="btn btn-primary">Explore Products</a>
      </div>
    } @else {
      <div class="wish-grid">
        @for (p of items(); track p.id) {
          <div class="card wish-card">
            <a [routerLink]="['/products', p.id]" class="wish-img">
              <img [src]="p.imageUrl || '/images/wireless-mouse.jpg'" [alt]="p.name" loading="lazy" />
            </a>
            <div class="wish-info">
              <div class="brand">{{ p.brand }} &middot; {{ p.category }}</div>
              <a [routerLink]="['/products', p.id]" class="name">{{ p.name }}</a>
              <div class="rating-row">
                <span class="rating-pill">{{ p.rating.toFixed(1) }} &#9733;</span>
                <span class="assured-badge">Assured</span>
              </div>
              <div class="price-row">
                <strong>{{ p.price | currency: 'INR' : 'symbol' : '1.0-0' }}</strong>
                @if (p.originalPrice && p.originalPrice > p.price) {
                  <span class="mrp-strike">{{ p.originalPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
                  <span class="discount-text">{{ p.discountPercent }}% off</span>
                }
              </div>
              <div class="actions">
                <button class="btn btn-amber btn-sm" [disabled]="p.stock === 0" (click)="moveToCart(p)">
                  Move to Cart
                </button>
                <button class="btn btn-danger btn-sm" (click)="remove(p)">Remove</button>
              </div>
            </div>
          </div>
        }
      </div>
    }
  `,
  styles: `
    .header-bar {
      padding: 1rem 1.25rem;
      margin-bottom: 1rem;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    h1 { margin: 0; font-size: 1.35rem; }
    .subtitle { margin: 0.15rem 0 0; color: var(--subtle); font-size: 0.85rem; }
    .wish-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
      gap: 0.9rem;
    }
    .wish-card {
      display: flex;
      gap: 1rem;
      padding: 0.9rem;
      align-items: center;
    }
    .wish-img {
      width: 112px;
      height: 112px;
      border-radius: 6px;
      overflow: hidden;
      flex-shrink: 0;
      background: #f4f6fa;
    }
    .wish-img img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .wish-info { display: flex; flex-direction: column; gap: 0.25rem; flex: 1; min-width: 0; }
    .brand { font-size: 0.72rem; font-weight: 700; color: var(--subtle); text-transform: uppercase; }
    .name { font-weight: 600; font-size: 0.95rem; text-decoration: none; }
    .name:hover { color: var(--fk-blue); }
    .rating-row, .price-row, .actions { display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap; }
    .actions { margin-top: 0.35rem; }
    .empty { padding: 2.5rem; text-align: center; color: var(--muted); }
  `,
})
export class WishlistComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);

  readonly items = signal<Product[]>([]);
  readonly loading = signal(true);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.getWishlist().subscribe({
      next: (list) => {
        this.items.set(list);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.api.showToast('Failed to load wishlist.', 'error');
      },
    });
  }

  moveToCart(p: Product): void {
    if (!this.auth.requireMember(`Please register or sign in to move "${p.name}" to your cart.`)) {
      return;
    }
    this.api.addToCart(p.id, 1).subscribe({
      next: () => {
        this.api.toggleWishlist(p.id).subscribe(() => {
          this.api.showToast(`Moved "${p.name}" to cart.`);
          this.load();
        });
      },
      error: (err) => this.api.showToast(err?.error?.message || 'Could not add to cart.', 'error'),
    });
  }

  remove(p: Product): void {
    this.api.toggleWishlist(p.id).subscribe({
      next: () => {
        this.api.showToast('Removed from wishlist.');
        this.load();
      },
    });
  }
}
