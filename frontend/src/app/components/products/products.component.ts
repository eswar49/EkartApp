import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PRODUCT_CATEGORIES, Product } from '../../models';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-products',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, FormsModule, RouterLink],
  template: `
    <div class="plp-layout">
      <!-- Left Filter Sidebar -->
      <aside class="filters card">
        <div class="filters-head">
          <h2>Filters</h2>
          <button class="clear-link" (click)="clearFilters()">CLEAR ALL</button>
        </div>

        <div class="filter-group">
          <h3>Category</h3>
          <button class="filter-opt" [class.active]="!selectedCategory()" (click)="setCategory('')">
            All Categories
          </button>
          @for (cat of categories; track cat) {
            <button
              class="filter-opt"
              [class.active]="selectedCategory() === cat"
              (click)="setCategory(cat)"
            >
              {{ cat }}
            </button>
          }
        </div>

        <div class="filter-group">
          <h3>Price Range</h3>
          <select [ngModel]="priceRange()" (ngModelChange)="priceRange.set($event)">
            <option value="all">All Prices</option>
            <option value="u5k">Under &#8377;5,000</option>
            <option value="5k-25k">&#8377;5,000 &ndash; &#8377;25,000</option>
            <option value="25k-60k">&#8377;25,000 &ndash; &#8377;60,000</option>
            <option value="60k+">Above &#8377;60,000</option>
          </select>
        </div>

        <div class="filter-group">
          <h3>Customer Rating</h3>
          <label class="check-row">
            <input type="radio" name="minRating" [checked]="minRating() === 0" (change)="minRating.set(0)" />
            All Ratings
          </label>
          <label class="check-row">
            <input type="radio" name="minRating" [checked]="minRating() === 4" (change)="minRating.set(4)" />
            4&#9733; &amp; above
          </label>
          <label class="check-row">
            <input type="radio" name="minRating" [checked]="minRating() === 4.5" (change)="minRating.set(4.5)" />
            4.5&#9733; &amp; above
          </label>
        </div>

        <div class="filter-group">
          <label class="check-row">
            <input type="checkbox" [ngModel]="inStockOnly()" (ngModelChange)="inStockOnly.set($event)" />
            <strong>In Stock Only</strong>
          </label>
        </div>
      </aside>

      <!-- Right Listing Content (Customer View — Add/Edit/Delete is Seller Hub only) -->
      <section class="plp-main">
        <div class="card plp-header">
          <div class="plp-title-row">
            <div>
              <h1>{{ selectedCategory() || 'All Products' }}</h1>
              <span class="subtitle">
                Showing {{ filteredProducts().length }} of {{ products().length }} products
                @if (searchTerm()) {
                  for &ldquo;{{ searchTerm() }}&rdquo;
                }
              </span>
            </div>
            @if (auth.isSeller()) {
              <a routerLink="/seller" class="btn btn-amber btn-sm">Open Seller Hub to Add Products &rarr;</a>
            }
          </div>

          <div class="sort-tabs">
            <span class="sort-label">Sort By</span>
            <button [class.active]="sortBy() === 'relevance'" (click)="sortBy.set('relevance')">Relevance</button>
            <button [class.active]="sortBy() === 'price-asc'" (click)="sortBy.set('price-asc')">Price -- Low to High</button>
            <button [class.active]="sortBy() === 'price-desc'" (click)="sortBy.set('price-desc')">Price -- High to Low</button>
            <button [class.active]="sortBy() === 'rating'" (click)="sortBy.set('rating')">Rating</button>
            <button [class.active]="sortBy() === 'discount'" (click)="sortBy.set('discount')">Discount</button>
          </div>
        </div>

        @if (loading()) {
          <div class="product-grid">
            @for (n of [1, 2, 3, 4, 5, 6]; track n) {
              <div class="card skeleton-card"></div>
            }
          </div>
        } @else if (filteredProducts().length === 0) {
          <div class="card empty">
            <h3>No products found</h3>
            <p>Try clearing filters or searching for something else.</p>
            <button class="btn btn-primary btn-sm" (click)="clearFilters()">Reset Filters</button>
          </div>
        } @else {
          <div class="product-grid">
            @for (p of filteredProducts(); track p.id) {
              <div class="card product-card">
                <button
                  class="wish-btn"
                  [class.saved]="api.isWishlisted(p.id)"
                  (click)="toggleWish(p, $event)"
                  aria-label="Toggle wishlist"
                >
                  {{ api.isWishlisted(p.id) ? '&#9829;' : '&#9825;' }}
                </button>
                <a [routerLink]="['/products', p.id]" class="card-link">
                  <div class="image-box">
                    <img
                      [src]="p.imageUrl || '/images/wireless-mouse.jpg'"
                      [alt]="p.name"
                      loading="lazy"
                      decoding="async"
                      width="320"
                      height="320"
                    />
                    @if (p.stock === 0) {
                      <span class="oos-tag">Out of Stock</span>
                    } @else if (p.stock <= 5) {
                      <span class="few-tag">Only {{ p.stock }} left</span>
                    }
                  </div>
                  <div class="card-info">
                    <div class="brand-row">
                      <span>{{ p.brand }}</span>
                      <span class="cat-mini">{{ p.category }}</span>
                    </div>
                    <h3>{{ p.name }}</h3>
                    <div class="rating-row">
                      <span class="rating-pill">{{ p.rating.toFixed(1) }} &#9733;</span>
                      <span class="rev">({{ p.reviewCount.toLocaleString() }})</span>
                      <span class="assured-badge">Assured</span>
                    </div>
                    <div class="price-row">
                      <strong>{{ p.price | currency: 'INR' : 'symbol' : '1.0-0' }}</strong>
                      @if (p.originalPrice && p.originalPrice > p.price) {
                        <span class="mrp-strike">{{ p.originalPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
                        <span class="discount-text">{{ p.discountPercent }}% off</span>
                      }
                    </div>
                    <div class="meta-row">
                      <span class="delivery-note">Free delivery</span>
                      @if (p.sellerName) {
                        <span class="seller-note">by {{ p.sellerName }}</span>
                      }
                    </div>
                  </div>
                </a>
                <div class="card-footer">
                  <button class="btn btn-amber btn-sm flex-1" [disabled]="p.stock === 0" (click)="addToCart(p)">
                    Add to Cart
                  </button>
                  <button class="btn btn-orange btn-sm flex-1" [disabled]="p.stock === 0" (click)="buyNow(p)">
                    Buy Now
                  </button>
                </div>
              </div>
            }
          </div>
        }
      </section>
    </div>
  `,
  styles: `
    .plp-layout { display: grid; grid-template-columns: 245px 1fr; gap: 1rem; align-items: start; }
    .filters { padding: 1rem; position: sticky; top: 72px; }
    .filters-head { display: flex; justify-content: space-between; align-items: center; padding-bottom: 0.65rem; border-bottom: 1px solid var(--border); }
    .filters-head h2 { margin: 0; font-size: 1.05rem; }
    .clear-link { background: none; border: none; color: var(--fk-blue); font-size: 0.74rem; font-weight: 700; cursor: pointer; }
    .filter-group { padding: 0.85rem 0; border-bottom: 1px solid var(--border); display: flex; flex-direction: column; gap: 0.35rem; }
    .filter-group:last-child { border-bottom: none; padding-bottom: 0; }
    .filter-group h3 { margin: 0 0 0.25rem; font-size: 0.76rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--subtle); }
    .filter-opt { background: none; border: none; text-align: left; padding: 0.3rem 0.45rem; border-radius: 4px; font-size: 0.86rem; color: var(--text); cursor: pointer; }
    .filter-opt:hover { background: #f1f5f9; }
    .filter-opt.active { background: #ccfbf1; color: var(--fk-blue); font-weight: 700; }
    .check-row { display: flex; align-items: center; gap: 0.45rem; font-size: 0.86rem; cursor: pointer; }
    .plp-header { padding: 0.9rem 1.15rem 0; margin-bottom: 0.85rem; }
    .plp-title-row { display: flex; justify-content: space-between; align-items: center; gap: 1rem; margin-bottom: 0.65rem; flex-wrap: wrap; }
    h1 { margin: 0; font-size: 1.3rem; }
    .subtitle { font-size: 0.82rem; color: var(--subtle); }
    .sort-tabs { display: flex; align-items: center; gap: 1rem; overflow-x: auto; border-top: 1px solid var(--border); padding-top: 0.55rem; }
    .sort-label { font-size: 0.82rem; font-weight: 700; color: var(--text); white-space: nowrap; }
    .sort-tabs button { background: none; border: none; border-bottom: 2px solid transparent; padding: 0.3rem 0 0.5rem; font-size: 0.84rem; color: var(--muted); cursor: pointer; white-space: nowrap; }
    .sort-tabs button.active { color: var(--fk-blue); font-weight: 700; border-bottom-color: var(--fk-blue); }
    .product-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 0.9rem; }
    .product-card { position: relative; display: flex; flex-direction: column; padding: 0.75rem; transition: transform 0.15s ease, box-shadow 0.15s ease; }
    .product-card:hover { transform: translateY(-2px); box-shadow: var(--shadow-md); }
    .wish-btn { position: absolute; top: 0.65rem; right: 0.65rem; width: 30px; height: 30px; border-radius: 50%; border: 1px solid var(--border); background: rgba(255, 255, 255, 0.95); color: #94a3b8; cursor: pointer; z-index: 2; display: flex; align-items: center; justify-content: center; font-size: 1rem; }
    .wish-btn.saved { color: #e11d48; border-color: #fecdd3; background: #fff1f2; }
    .card-link { text-decoration: none; color: inherit; display: flex; flex-direction: column; flex: 1; }
    .image-box { position: relative; aspect-ratio: 1 / 1; border-radius: 6px; overflow: hidden; background: #f4f6fa; margin-bottom: 0.6rem; }
    .image-box img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .oos-tag, .few-tag { position: absolute; left: 0.5rem; bottom: 0.5rem; font-size: 0.7rem; font-weight: 700; padding: 0.16rem 0.45rem; border-radius: 3px; }
    .oos-tag { background: var(--danger); color: #fff; }
    .few-tag { background: var(--warning-bg); color: var(--warning); border: 1px solid #fde68a; }
    .card-info { display: flex; flex-direction: column; gap: 0.25rem; flex: 1; }
    .brand-row { display: flex; justify-content: space-between; align-items: center; font-size: 0.73rem; font-weight: 700; color: var(--subtle); text-transform: uppercase; }
    .cat-mini { background: #f1f5f9; padding: 0.08rem 0.38rem; border-radius: 3px; font-size: 0.66rem; }
    h3 { margin: 0; font-size: 0.92rem; font-weight: 600; line-height: 1.3; }
    .rating-row { display: flex; align-items: center; flex-wrap: wrap; gap: 0.35rem; margin-top: 0.1rem; }
    .rev { font-size: 0.75rem; color: var(--subtle); }
    .price-row { display: flex; align-items: baseline; flex-wrap: wrap; gap: 0.4rem; margin-top: 0.15rem; }
    .price-row strong { font-size: 1.12rem; }
    .meta-row { display: flex; justify-content: space-between; align-items: center; font-size: 0.74rem; gap: 0.4rem; }
    .delivery-note { color: var(--fk-green); font-weight: 600; }
    .seller-note { color: var(--subtle); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .card-footer { display: flex; gap: 0.4rem; margin-top: 0.55rem; }
    .flex-1 { flex: 1; }
    .skeleton-card { height: 360px; background: linear-gradient(90deg, #f1f5f9 25%, #e2e8f0 50%, #f1f5f9 75%); background-size: 200% 100%; animation: shimmer 1.2s infinite; }
    @keyframes shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }
    .empty { padding: 2.5rem; text-align: center; color: var(--muted); }
    @media (max-width: 900px) {
      .plp-layout { grid-template-columns: 1fr; }
      .filters { position: static; }
    }
  `,
})
export class ProductsComponent implements OnInit {
  protected readonly api = inject(ApiService);
  protected readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly categories = PRODUCT_CATEGORIES;
  readonly products = signal<Product[]>([]);
  readonly loading = signal(true);
  readonly selectedCategory = signal('');
  readonly searchTerm = signal('');
  readonly priceRange = signal<'all' | 'u5k' | '5k-25k' | '25k-60k' | '60k+'>('all');
  readonly minRating = signal(0);
  readonly inStockOnly = signal(false);
  readonly sortBy = signal<'relevance' | 'price-asc' | 'price-desc' | 'rating' | 'discount'>('relevance');

  readonly filteredProducts = computed(() => {
    const cat = this.selectedCategory().trim().toLowerCase();
    const q = this.searchTerm().trim().toLowerCase();
    const range = this.priceRange();
    const rating = this.minRating();
    const stockOnly = this.inStockOnly();

    const list = this.products().filter((p) => {
      if (cat && p.category.toLowerCase() !== cat) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.brand.toLowerCase().includes(q) &&
        !p.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (rating > 0 && p.rating < rating) return false;
      if (stockOnly && p.stock <= 0) return false;
      if (range === 'u5k' && p.price >= 5000) return false;
      if (range === '5k-25k' && (p.price < 5000 || p.price > 25000)) return false;
      if (range === '25k-60k' && (p.price < 25000 || p.price > 60000)) return false;
      if (range === '60k+' && p.price <= 60000) return false;
      return true;
    });

    switch (this.sortBy()) {
      case 'price-asc':
        return [...list].sort((a, b) => a.price - b.price);
      case 'price-desc':
        return [...list].sort((a, b) => b.price - a.price);
      case 'rating':
        return [...list].sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
      case 'discount':
        return [...list].sort((a, b) => b.discountPercent - a.discountPercent);
      default:
        return list;
    }
  });

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((params) => {
      this.selectedCategory.set(params.get('category') ?? '');
      this.searchTerm.set(params.get('q') ?? '');
    });
    this.loadProducts(false);
  }

  loadProducts(forceRefresh: boolean): void {
    if (forceRefresh || !this.api.products()) this.loading.set(true);
    this.api.getProducts(forceRefresh).subscribe({
      next: (list) => {
        this.products.set(list);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.api.showToast('Failed to load products.', 'error');
      },
    });
  }

  setCategory(cat: string): void {
    this.router.navigate(['/products'], { queryParams: cat ? { category: cat } : {} });
  }

  clearFilters(): void {
    this.priceRange.set('all');
    this.minRating.set(0);
    this.inStockOnly.set(false);
    this.sortBy.set('relevance');
    this.router.navigate(['/products']);
  }

  toggleWish(p: Product, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.api.toggleWishlist(p.id).subscribe({
      next: (res) =>
        this.api.showToast(res.inWishlist ? 'Saved to wishlist!' : 'Removed from wishlist.'),
      error: () => this.api.showToast('Could not update wishlist.', 'error'),
    });
  }

  addToCart(p: Product): void {
    if (!this.auth.requireMember(`Please register or sign in to add "${p.name}" to your cart.`)) {
      return;
    }
    this.api.addToCart(p.id, 1).subscribe({
      next: () => this.api.showToast(`Added "${p.name}" to cart.`),
      error: (err) => this.api.showToast(err?.error?.message || 'Could not add to cart.', 'error'),
    });
  }

  buyNow(p: Product): void {
    if (!this.auth.requireMember(`Only registered members can buy "${p.name}". Please register to continue.`)) {
      return;
    }
    this.api.addToCart(p.id, 1).subscribe({
      next: () => this.router.navigate(['/cart']),
      error: (err) => this.api.showToast(err?.error?.message || 'Could not add to cart.', 'error'),
    });
  }
}
