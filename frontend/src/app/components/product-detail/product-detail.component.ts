import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Product, ProductReview } from '../../models';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-product-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, DatePipe, FormsModule, RouterLink],
  template: `
    @if (loading()) {
      <div class="card empty">Loading product details...</div>
    } @else if (product(); as p) {
      <div class="breadcrumb">
        <a routerLink="/">Home</a> &rsaquo;
        <a routerLink="/products" [queryParams]="{ category: p.category }">{{ p.category }}</a> &rsaquo;
        <span>{{ p.name }}</span>
      </div>

      <div class="card pdp-grid">
        <div class="pdp-left">
          <div class="main-img">
            <img [src]="p.imageUrl || '/images/wireless-mouse.jpg'" [alt]="p.name" />
          </div>
          <div class="cta-row">
            <button class="btn btn-amber btn-lg" [disabled]="p.stock === 0" (click)="addToCart(p)">
              ADD TO CART
            </button>
            <button class="btn btn-orange btn-lg" [disabled]="p.stock === 0" (click)="buyNow(p)">
              BUY NOW
            </button>
          </div>
        </div>

        <div class="pdp-right">
          <div class="brand-line">
            <span class="brand-tag">{{ p.brand }}</span>
            <span class="assured-badge">Ekart Assured</span>
            @if (p.sellerName) {
              <span class="seller-tag">Sold by {{ p.sellerName }}</span>
            }
            <button
              class="btn btn-secondary btn-sm wish-toggle"
              [class.saved]="api.isWishlisted(p.id)"
              (click)="toggleWish(p)"
            >
              {{ api.isWishlisted(p.id) ? '&#9829; Wishlisted' : '&#9825; Wishlist' }}
            </button>
          </div>

          <h1>{{ p.name }}</h1>

          <div class="rating-line">
            <span class="rating-pill">{{ p.rating.toFixed(1) }} &#9733;</span>
            <span class="muted">{{ p.reviewCount.toLocaleString() }} Ratings &amp; Reviews</span>
          </div>

          <div class="price-block">
            <span class="big-price">{{ p.price | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
            @if (p.originalPrice && p.originalPrice > p.price) {
              <span class="mrp-strike lg">{{ p.originalPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
              <span class="discount-text lg">{{ p.discountPercent }}% off</span>
            }
          </div>

          <div class="stock-line" [class.low]="p.stock <= 5">
            @if (p.stock === 0) {
              Currently Out of Stock
            } @else if (p.stock <= 5) {
              Hurry, only {{ p.stock }} left in stock!
            } @else {
              In Stock ({{ p.stock }} units available) &middot; Free Delivery
            }
          </div>

          <div class="qty-row">
            <span>Quantity</span>
            <div class="qty-ctrl">
              <button class="btn btn-secondary btn-sm" (click)="qty.set(Math.max(1, qty() - 1))">-</button>
              <strong>{{ qty() }}</strong>
              <button class="btn btn-secondary btn-sm" (click)="qty.set(Math.min(p.stock || 1, qty() + 1))">+</button>
            </div>
          </div>

          <div class="offers-box">
            <h3>Available Offers</h3>
            <ul>
              <li><strong>EKART10</strong> &mdash; Extra 10% off on any order</li>
              <li><strong>SAVE500</strong> &mdash; Flat &#8377;500 off on orders above &#8377;5,000</li>
              <li><strong>BIGSALE</strong> &mdash; Flat 15% off on orders above &#8377;20,000</li>
            </ul>
          </div>

          <div class="desc-box">
            <h3>Product Highlights</h3>
            <p>{{ p.description || 'Quality verified product with official brand warranty and Ekart Assured fast delivery.' }}</p>
          </div>
        </div>
      </div>

      <!-- Customer Reviews Section -->
      <section class="card reviews-box">
        <div class="reviews-head">
          <div>
            <h2>Ratings &amp; Reviews</h2>
            <div class="rating-line small">
              <span class="rating-pill">{{ p.rating.toFixed(1) }} &#9733;</span>
              <span class="muted">{{ reviews().length }} posted review(s)</span>
            </div>
          </div>
        </div>

        @if (auth.isLoggedIn()) {
          <form class="review-form" (ngSubmit)="submitReview(p)">
            <div class="star-picker">
              <span>Your Rating:</span>
              @for (star of [1, 2, 3, 4, 5]; track star) {
                <button
                  type="button"
                  class="star-btn"
                  [class.active]="star <= reviewRating()"
                  (click)="reviewRating.set(star)"
                  [attr.aria-label]="'Rate ' + star + ' stars'"
                >
                  &#9733;
                </button>
              }
              <strong class="star-text">{{ reviewRating() }}/5</strong>
            </div>
            <textarea
              [(ngModel)]="reviewComment"
              name="reviewComment"
              rows="2"
              placeholder="Share what you liked or disliked about this product..."
              required
              minlength="3"
              maxlength="500"
            ></textarea>
            <div>
              <button type="submit" class="btn btn-primary btn-sm" [disabled]="postingReview()">
                {{ postingReview() ? 'Posting...' : 'Submit Review' }}
              </button>
            </div>
          </form>
        } @else {
          <div class="review-login-prompt">
            <span>Only registered members can post reviews.</span>
            <button class="btn btn-orange btn-sm" (click)="auth.requireMember('Please register or sign in to write a product review.')">
              Login / Register to Review
            </button>
          </div>
        }

        @if (reviews().length === 0) {
          <p class="no-reviews">No customer reviews yet. Be the first to review {{ p.name }}!</p>
        } @else {
          <div class="review-list">
            @for (r of reviews(); track r.id) {
              <div class="review-item">
                <div class="review-top">
                  <span class="rating-pill">{{ r.rating }} &#9733;</span>
                  <strong>{{ r.userName }}</strong>
                  <span class="rev-date">{{ r.createdAt | date: 'mediumDate' }}</span>
                </div>
                <p class="review-comment">{{ r.comment }}</p>
              </div>
            }
          </div>
        }
      </section>

      @if (related().length > 0) {
        <section class="card related-box">
          <h2>Similar in {{ p.category }}</h2>
          <div class="rel-grid">
            @for (r of related(); track r.id) {
              <a [routerLink]="['/products', r.id]" class="rel-card">
                <img [src]="r.imageUrl || '/images/wireless-mouse.jpg'" [alt]="r.name" loading="lazy" />
                <div class="rel-name">{{ r.name }}</div>
                <strong>{{ r.price | currency: 'INR' : 'symbol' : '1.0-0' }}</strong>
              </a>
            }
          </div>
        </section>
      }
    } @else {
      <div class="card empty">
        <h2>Product not found</h2>
        <a routerLink="/products" class="btn btn-primary">Back to Products</a>
      </div>
    }
  `,
  styles: `
    .breadcrumb { font-size: 0.82rem; color: var(--subtle); margin-bottom: 0.75rem; }
    .breadcrumb a { color: var(--fk-blue); text-decoration: none; }
    .pdp-grid { display: grid; grid-template-columns: 420px 1fr; gap: 2rem; padding: 1.5rem; margin-bottom: 1rem; }
    .main-img { aspect-ratio: 1 / 1; background: #f4f6fa; border: 1px solid var(--border); border-radius: 8px; overflow: hidden; margin-bottom: 1rem; }
    .main-img img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .cta-row { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; }
    .btn-lg { padding: 0.82rem 1rem; font-size: 0.96rem; }
    .brand-line { display: flex; align-items: center; gap: 0.6rem; margin-bottom: 0.5rem; flex-wrap: wrap; }
    .brand-tag { font-size: 0.82rem; font-weight: 700; text-transform: uppercase; color: var(--subtle); }
    .seller-tag { font-size: 0.78rem; color: var(--muted); }
    .wish-toggle { margin-left: auto; }
    .wish-toggle.saved { color: #e11d48; border-color: #fecdd3; background: #fff1f2; }
    h1 { margin: 0 0 0.5rem; font-size: 1.65rem; }
    .rating-line { display: flex; align-items: center; gap: 0.6rem; margin-bottom: 1rem; }
    .rating-line.small { margin-bottom: 0; }
    .muted { font-size: 0.88rem; color: var(--subtle); }
    .price-block { display: flex; align-items: baseline; gap: 0.75rem; margin-bottom: 0.45rem; }
    .big-price { font-size: 2rem; font-weight: 800; }
    .lg { font-size: 1rem; }
    .stock-line { font-size: 0.9rem; font-weight: 600; color: var(--fk-green); margin-bottom: 1rem; }
    .stock-line.low { color: var(--danger); }
    .qty-row { display: flex; align-items: center; gap: 1rem; margin-bottom: 1.25rem; font-size: 0.9rem; font-weight: 600; }
    .qty-ctrl { display: inline-flex; align-items: center; gap: 0.65rem; }
    .offers-box, .desc-box { border-top: 1px solid var(--border); padding-top: 0.95rem; margin-top: 0.95rem; }
    .offers-box h3, .desc-box h3 { margin: 0 0 0.45rem; font-size: 0.95rem; }
    .offers-box ul { margin: 0; padding-left: 1.2rem; font-size: 0.88rem; display: flex; flex-direction: column; gap: 0.3rem; }
    .offers-box strong { color: var(--fk-green); }
    .desc-box p { margin: 0; color: var(--muted); font-size: 0.92rem; line-height: 1.6; }

    /* Reviews */
    .reviews-box { padding: 1.35rem 1.5rem; margin-bottom: 1rem; }
    .reviews-head h2 { margin: 0 0 0.35rem; font-size: 1.2rem; }
    .review-form { margin-top: 1rem; background: #f8fafc; border: 1px solid var(--border); border-radius: 8px; padding: 1rem; display: flex; flex-direction: column; gap: 0.65rem; }
    .star-picker { display: flex; align-items: center; gap: 0.3rem; font-size: 0.88rem; font-weight: 600; color: var(--muted); }
    .star-btn { background: none; border: none; font-size: 1.45rem; color: #cbd5e1; cursor: pointer; padding: 0 0.1rem; line-height: 1; }
    .star-btn.active { color: #f59e0b; }
    .star-text { margin-left: 0.35rem; color: var(--text); }
    .review-login-prompt { margin-top: 0.85rem; padding: 0.8rem 1rem; background: #fffbeb; border: 1px solid #fde68a; border-radius: 6px; display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; font-size: 0.9rem; }
    .no-reviews { color: var(--subtle); font-size: 0.9rem; margin: 1rem 0 0; }
    .review-list { margin-top: 1rem; display: flex; flex-direction: column; gap: 0.75rem; }
    .review-item { border-top: 1px solid var(--border); padding-top: 0.8rem; }
    .review-top { display: flex; align-items: center; gap: 0.55rem; font-size: 0.88rem; }
    .rev-date { margin-left: auto; font-size: 0.78rem; color: var(--subtle); }
    .review-comment { margin: 0.35rem 0 0; font-size: 0.92rem; color: var(--text); }

    .related-box { padding: 1.25rem; }
    .related-box h2 { margin: 0 0 0.9rem; font-size: 1.15rem; }
    .rel-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.9rem; }
    .rel-card { text-decoration: none; border: 1px solid var(--border); border-radius: 6px; padding: 0.7rem; display: flex; flex-direction: column; gap: 0.35rem; }
    .rel-card img { width: 100%; aspect-ratio: 1 / 1; object-fit: cover; border-radius: 6px; background: #f4f6fa; }
    .rel-name { font-size: 0.88rem; font-weight: 600; }
    .empty { padding: 2.5rem; text-align: center; }
    @media (max-width: 860px) { .pdp-grid { grid-template-columns: 1fr; } .rel-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  `,
})
export class ProductDetailComponent implements OnInit {
  protected readonly api = inject(ApiService);
  protected readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly Math = Math;

  readonly product = signal<Product | null>(null);
  readonly reviews = signal<ProductReview[]>([]);
  readonly related = signal<Product[]>([]);
  readonly loading = signal(true);
  readonly qty = signal(1);
  readonly reviewRating = signal(5);
  readonly postingReview = signal(false);

  reviewComment = '';

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const id = Number(params.get('id'));
      this.qty.set(1);
      this.load(id);
    });
  }

  private load(id: number): void {
    this.loading.set(true);
    this.api.getProductById(id).subscribe({
      next: (p) => {
        this.product.set(p);
        this.loading.set(false);
        this.api.getReviews(id).subscribe({ next: (list) => this.reviews.set(list), error: () => {} });
        this.api.getProducts().subscribe((all) => {
          this.related.set(all.filter((x) => x.category === p.category && x.id !== p.id).slice(0, 4));
        });
      },
      error: () => {
        this.product.set(null);
        this.loading.set(false);
      },
    });
  }

  submitReview(p: Product): void {
    const comment = this.reviewComment.trim();
    if (comment.length < 3) {
      this.api.showToast('Please write at least 3 characters for your review.', 'error');
      return;
    }
    this.postingReview.set(true);
    this.api.addReview(p.id, { rating: this.reviewRating(), comment }).subscribe({
      next: (res) => {
        this.postingReview.set(false);
        this.reviewComment = '';
        this.reviewRating.set(5);
        this.reviews.update((list) => [res.review, ...list]);
        this.product.update((cur) =>
          cur ? { ...cur, rating: res.rating, reviewCount: res.reviewCount } : cur
        );
        this.api.showToast('Review submitted! Product rating updated.');
      },
      error: (err) => {
        this.postingReview.set(false);
        this.api.showToast(err?.error?.message || 'Could not post review.', 'error');
      },
    });
  }

  toggleWish(p: Product): void {
    this.api.toggleWishlist(p.id).subscribe({
      next: (res) =>
        this.api.showToast(res.inWishlist ? 'Added to wishlist!' : 'Removed from wishlist.'),
    });
  }

  addToCart(p: Product): void {
    if (!this.auth.requireMember(`Please register or sign in to add "${p.name}" to your cart.`)) {
      return;
    }
    this.api.addToCart(p.id, this.qty()).subscribe({
      next: () => this.api.showToast(`Added ${this.qty()} × "${p.name}" to cart.`),
      error: (err) => this.api.showToast(err?.error?.message || 'Could not add to cart.', 'error'),
    });
  }

  buyNow(p: Product): void {
    if (!this.auth.requireMember(`Only registered members can buy "${p.name}". Please register to continue.`)) {
      return;
    }
    this.api.addToCart(p.id, this.qty()).subscribe({
      next: () => this.router.navigate(['/cart']),
      error: (err) => this.api.showToast(err?.error?.message || 'Could not add to cart.', 'error'),
    });
  }
}
