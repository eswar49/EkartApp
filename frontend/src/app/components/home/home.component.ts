import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { PRODUCT_CATEGORIES, Product } from '../../models';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';

interface HeroSlide {
  badge: string;
  title: string;
  subtitle: string;
  cta: string;
  category: string;
  gradient: string;
  image: string;
}

@Component({
  selector: 'app-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, RouterLink],
  template: `
    @if (!auth.isLoggedIn()) {
      <section class="guest-cta card">
        <div class="guest-copy">
          <span class="cta-pill">Members Get Exclusive Offers</span>
          <h2>Sign in or Register to Shop, Add to Cart &amp; Checkout</h2>
          <p>Create a free <strong>Customer</strong> account to buy, or join as a <strong>Seller</strong> to list and manage your products.</p>
        </div>
        <div class="guest-actions">
          <a routerLink="/login" class="btn btn-primary cta-big">Login</a>
          <a routerLink="/register" class="btn btn-orange cta-big">Register Free</a>
        </div>
      </section>
    }

    <!-- Hero Banner Carousel -->
    <section class="hero card" (mouseenter)="pause()" (mouseleave)="resume()">
      @for (slide of slides; track slide.title; let i = $index) {
        @if (i === activeSlide()) {
          <div class="hero-slide" [style.background]="slide.gradient">
            <div class="hero-copy">
              <span class="hero-badge">{{ slide.badge }}</span>
              <h1>{{ slide.title }}</h1>
              <p>{{ slide.subtitle }}</p>
              <a routerLink="/products" [queryParams]="{ category: slide.category }" class="btn btn-amber hero-cta">
                {{ slide.cta }} &rarr;
              </a>
            </div>
            <div class="hero-art">
              <img [src]="slide.image" [alt]="slide.title" decoding="async" />
            </div>
          </div>
        }
      }
      <button class="hero-arrow prev" (click)="prev()" aria-label="Previous slide">&#10094;</button>
      <button class="hero-arrow next" (click)="next()" aria-label="Next slide">&#10095;</button>
      <div class="hero-dots">
        @for (slide of slides; track slide.title; let i = $index) {
          <button
            class="dot"
            [class.active]="i === activeSlide()"
            (click)="activeSlide.set(i)"
            [attr.aria-label]="'Slide ' + (i + 1)"
          ></button>
        }
      </div>
    </section>

    <!-- Trust / Value Strip -->
    <section class="trust-strip card">
      <div><strong>Free Delivery</strong><span>On every order</span></div>
      <div><strong>Ekart Assured</strong><span>Quality &amp; warranty verified</span></div>
      <div><strong>Easy Returns</strong><span>7-day replacement window</span></div>
      <div><strong>Extra 10% Off</strong><span>Use coupon <code>EKART10</code></span></div>
    </section>

    <!-- Deals of the Day -->
    <section class="shelf card">
      <div class="shelf-header">
        <div>
          <h2>Top Deals of the Day</h2>
          <p class="shelf-sub">Biggest discounts across electronics &amp; home appliances</p>
        </div>
        <a routerLink="/products" class="btn btn-primary btn-sm">VIEW ALL</a>
      </div>

      @if (loading()) {
        <div class="shelf-grid">
          @for (n of [1, 2, 3, 4, 5]; track n) {
            <div class="skel-item"></div>
          }
        </div>
      } @else {
        <div class="shelf-grid">
          @for (p of topDeals(); track p.id) {
            <div class="deal-card">
              <button
                class="wish-btn"
                [class.saved]="api.isWishlisted(p.id)"
                (click)="toggleWish(p, $event)"
                [attr.aria-label]="api.isWishlisted(p.id) ? 'Remove from wishlist' : 'Add to wishlist'"
              >
                {{ api.isWishlisted(p.id) ? '&#9829;' : '&#9825;' }}
              </button>
              <a [routerLink]="['/products', p.id]" class="deal-link">
                <div class="deal-img">
                  <img [src]="p.imageUrl || '/images/wireless-mouse.jpg'" [alt]="p.name" loading="lazy" decoding="async" />
                </div>
                <div class="deal-brand">{{ p.brand }}</div>
                <div class="deal-name">{{ p.name }}</div>
                <div class="deal-rating">
                  <span class="rating-pill">{{ p.rating.toFixed(1) }} &#9733;</span>
                  <span class="rev">({{ p.reviewCount }})</span>
                </div>
                <div class="deal-price">
                  <strong>{{ p.price | currency: 'INR' : 'symbol' : '1.0-0' }}</strong>
                  @if (p.originalPrice && p.originalPrice > p.price) {
                    <span class="mrp-strike">{{ p.originalPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
                    <span class="discount-text">{{ p.discountPercent }}% off</span>
                  }
                </div>
              </a>
              <div class="deal-actions">
                <button class="btn btn-amber btn-sm flex-1" [disabled]="p.stock === 0" (click)="addToCart(p)">
                  {{ p.stock === 0 ? 'Out of Stock' : 'Add to Cart' }}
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

    <!-- Category Showcase Cards -->
    <section class="shelf card">
      <div class="shelf-header">
        <h2>Shop by Category</h2>
        <a routerLink="/products" class="view-link">Explore all {{ products().length }} items &rarr;</a>
      </div>
      <div class="cat-grid">
        @for (cat of categories; track cat) {
          <a routerLink="/products" [queryParams]="{ category: cat }" class="cat-showcase">
            <img [src]="categoryImage(cat)" [alt]="cat" loading="lazy" decoding="async" />
            <strong>{{ cat }}</strong>
            <span>{{ countByCategory(cat) }} items</span>
          </a>
        }
      </div>
    </section>

    <!-- Featured Mobiles & TVs Shelf -->
    <section class="shelf card">
      <div class="shelf-header">
        <div>
          <h2>Best of Mobiles &amp; TVs</h2>
          <p class="shelf-sub">Flagship smartphones and cinema-grade smart displays</p>
        </div>
        <a routerLink="/products" [queryParams]="{ category: 'Mobiles' }" class="btn btn-primary btn-sm">SHOP MOBILES</a>
      </div>
      <div class="shelf-grid">
        @for (p of mobilesAndTvs(); track p.id) {
          <div class="deal-card">
            <button
              class="wish-btn"
              [class.saved]="api.isWishlisted(p.id)"
              (click)="toggleWish(p, $event)"
              aria-label="Toggle wishlist"
            >
              {{ api.isWishlisted(p.id) ? '&#9829;' : '&#9825;' }}
            </button>
            <a [routerLink]="['/products', p.id]" class="deal-link">
              <div class="deal-img">
                <img [src]="p.imageUrl || '/images/galaxy-s25-ultra.jpg'" [alt]="p.name" loading="lazy" decoding="async" />
              </div>
              <div class="deal-brand">{{ p.brand }} &middot; {{ p.category }}</div>
              <div class="deal-name">{{ p.name }}</div>
              <div class="deal-rating">
                <span class="rating-pill">{{ p.rating.toFixed(1) }} &#9733;</span>
                <span class="assured-badge">Assured</span>
              </div>
              <div class="deal-price">
                <strong>{{ p.price | currency: 'INR' : 'symbol' : '1.0-0' }}</strong>
                @if (p.discountPercent > 0) {
                  <span class="discount-text">{{ p.discountPercent }}% off</span>
                }
              </div>
            </a>
            <button class="btn btn-primary btn-sm full-btn" [disabled]="p.stock === 0" (click)="addToCart(p)">
              Add to Cart
            </button>
          </div>
        }
      </div>
    </section>

    <!-- Home Appliances Shelf -->
    <section class="shelf card">
      <div class="shelf-header">
        <div>
          <h2>Cooling &amp; Home Appliances</h2>
          <p class="shelf-sub">Energy-efficient ACs, refrigerators, washers &amp; BLDC fans</p>
        </div>
        <a routerLink="/products" [queryParams]="{ category: 'Refrigerators' }" class="btn btn-primary btn-sm">VIEW APPLIANCES</a>
      </div>
      <div class="shelf-grid">
        @for (p of appliances(); track p.id) {
          <div class="deal-card">
            <button
              class="wish-btn"
              [class.saved]="api.isWishlisted(p.id)"
              (click)="toggleWish(p, $event)"
              aria-label="Toggle wishlist"
            >
              {{ api.isWishlisted(p.id) ? '&#9829;' : '&#9825;' }}
            </button>
            <a [routerLink]="['/products', p.id]" class="deal-link">
              <div class="deal-img">
                <img [src]="p.imageUrl || '/images/fridge-260.svg'" [alt]="p.name" loading="lazy" decoding="async" />
              </div>
              <div class="deal-brand">{{ p.brand }} &middot; {{ p.category }}</div>
              <div class="deal-name">{{ p.name }}</div>
              <div class="deal-rating">
                <span class="rating-pill">{{ p.rating.toFixed(1) }} &#9733;</span>
                <span class="rev">({{ p.reviewCount }})</span>
              </div>
              <div class="deal-price">
                <strong>{{ p.price | currency: 'INR' : 'symbol' : '1.0-0' }}</strong>
                @if (p.discountPercent > 0) {
                  <span class="discount-text">{{ p.discountPercent }}% off</span>
                }
              </div>
            </a>
            <button class="btn btn-primary btn-sm full-btn" [disabled]="p.stock === 0" (click)="addToCart(p)">
              Add to Cart
            </button>
          </div>
        }
      </div>
    </section>
  `,
  styles: `
    .hero {
      position: relative;
      overflow: hidden;
      margin-bottom: 1rem;
      border: none;
    }
    .guest-cta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1.25rem;
      flex-wrap: wrap;
      padding: 1rem 1.35rem;
      margin-bottom: 1rem;
      background: linear-gradient(120deg, #fffbeb 0%, #ffffff 55%, #f0fdfa 100%);
      border: 2px solid var(--fk-amber);
      box-shadow: 0 6px 20px rgba(245, 158, 11, 0.16);
    }
    .cta-pill {
      display: inline-block;
      background: #0f766e;
      color: #ffe500;
      font-size: 0.7rem;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      padding: 0.18rem 0.6rem;
      border-radius: 999px;
      margin-bottom: 0.35rem;
    }
    .guest-copy h2 { margin: 0 0 0.2rem; font-size: 1.18rem; color: #0f172a; }
    .guest-copy p { margin: 0; font-size: 0.88rem; color: var(--muted); }
    .guest-actions { display: flex; gap: 0.65rem; flex-shrink: 0; }
    .cta-big { padding: 0.68rem 1.45rem; font-size: 0.94rem; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.14); }
    .hero-slide {
      display: grid;
      grid-template-columns: 1.35fr 1fr;
      align-items: center;
      padding: 2rem 3.25rem;
      min-height: 290px;
      color: #fff;
      gap: 1.5rem;
    }
    .hero-badge {
      display: inline-block;
      background: var(--fk-yellow);
      color: #111827;
      font-size: 0.74rem;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      padding: 0.22rem 0.65rem;
      border-radius: 999px;
      margin-bottom: 0.75rem;
    }
    .hero-copy h1 {
      margin: 0 0 0.5rem;
      font-size: 2.15rem;
      line-height: 1.15;
      letter-spacing: -0.02em;
    }
    .hero-copy p {
      margin: 0 0 1.25rem;
      color: rgba(255, 255, 255, 0.9);
      font-size: 1rem;
      max-width: 480px;
    }
    .hero-cta {
      font-size: 0.92rem;
      padding: 0.62rem 1.35rem;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
    }
    .hero-art {
      display: flex;
      justify-content: center;
    }
    .hero-art img {
      width: 220px;
      height: 220px;
      object-fit: cover;
      border-radius: 16px;
      box-shadow: 0 14px 32px rgba(0, 0, 0, 0.28);
      background: #fff;
    }
    .hero-arrow {
      position: absolute;
      top: 50%;
      transform: translateY(-50%);
      background: rgba(255, 255, 255, 0.9);
      color: #111827;
      border: none;
      width: 34px;
      height: 58px;
      cursor: pointer;
      font-size: 1.1rem;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
    }
    .hero-arrow.prev { left: 0; border-radius: 0 6px 6px 0; }
    .hero-arrow.next { right: 0; border-radius: 6px 0 0 6px; }
    .hero-dots {
      position: absolute;
      bottom: 0.7rem;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      gap: 0.45rem;
    }
    .dot {
      width: 9px;
      height: 9px;
      border-radius: 999px;
      border: none;
      background: rgba(255, 255, 255, 0.45);
      cursor: pointer;
      padding: 0;
    }
    .dot.active {
      width: 24px;
      background: var(--fk-yellow);
    }
    .trust-strip {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      padding: 0.85rem 1rem;
      margin-bottom: 1rem;
      gap: 0.75rem;
      text-align: center;
    }
    .trust-strip div {
      display: flex;
      flex-direction: column;
      font-size: 0.85rem;
      border-right: 1px solid var(--border);
    }
    .trust-strip div:last-child { border-right: none; }
    .trust-strip span { color: var(--subtle); font-size: 0.78rem; }
    .trust-strip code {
      background: #eff6ff;
      color: var(--fk-blue);
      padding: 0.05rem 0.35rem;
      border-radius: 3px;
      font-weight: 700;
    }
    .shelf {
      padding: 1.15rem 1.25rem;
      margin-bottom: 1rem;
    }
    .shelf-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
      margin-bottom: 1rem;
    }
    .shelf-header h2 {
      margin: 0;
      font-size: 1.2rem;
    }
    .shelf-sub {
      margin: 0.1rem 0 0;
      color: var(--subtle);
      font-size: 0.84rem;
    }
    .view-link {
      color: var(--fk-blue);
      text-decoration: none;
      font-weight: 600;
      font-size: 0.88rem;
    }
    .shelf-grid {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 0.9rem;
    }
    .deal-card {
      position: relative;
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 0.75rem;
      display: flex;
      flex-direction: column;
      background: #fff;
      transition: transform 0.15s ease, box-shadow 0.15s ease;
    }
    .deal-card:hover {
      transform: translateY(-2px);
      box-shadow: var(--shadow-md);
    }
    .wish-btn {
      position: absolute;
      top: 0.5rem;
      right: 0.5rem;
      width: 30px;
      height: 30px;
      border-radius: 50%;
      border: 1px solid var(--border);
      background: rgba(255, 255, 255, 0.95);
      color: #94a3b8;
      font-size: 1rem;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 2;
    }
    .wish-btn.saved {
      color: #e11d48;
      border-color: #fecdd3;
      background: #fff1f2;
    }
    .deal-link {
      text-decoration: none;
      color: inherit;
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      flex: 1;
    }
    .deal-img {
      aspect-ratio: 1 / 1;
      border-radius: 6px;
      overflow: hidden;
      background: #f4f6fa;
      margin-bottom: 0.4rem;
    }
    .deal-img img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .deal-brand {
      font-size: 0.73rem;
      font-weight: 700;
      color: var(--subtle);
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }
    .deal-name {
      font-size: 0.88rem;
      font-weight: 600;
      line-height: 1.3;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .deal-rating {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      margin-top: 0.1rem;
    }
    .rev {
      font-size: 0.75rem;
      color: var(--subtle);
    }
    .deal-price {
      display: flex;
      align-items: baseline;
      flex-wrap: wrap;
      gap: 0.38rem;
      margin: 0.2rem 0 0.55rem;
    }
    .deal-price strong {
      font-size: 1rem;
    }
    .full-btn {
      width: 100%;
      margin-top: auto;
    }
    .deal-actions {
      display: flex;
      gap: 0.4rem;
      margin-top: auto;
    }
    .flex-1 {
      flex: 1;
      padding-left: 0.4rem;
      padding-right: 0.4rem;
      font-size: 0.78rem;
    }
    .cat-grid {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
      gap: 0.75rem;
    }
    .cat-showcase {
      text-decoration: none;
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      padding: 0.7rem 0.5rem;
      border: 1px solid var(--border);
      border-radius: 6px;
      background: #fafbfd;
      transition: transform 0.15s ease, border-color 0.15s ease;
    }
    .cat-showcase:hover {
      transform: translateY(-2px);
      border-color: var(--fk-blue);
    }
    .cat-showcase img {
      width: 78px;
      height: 78px;
      border-radius: 8px;
      object-fit: cover;
      margin-bottom: 0.45rem;
    }
    .cat-showcase strong {
      font-size: 0.82rem;
    }
    .cat-showcase span {
      font-size: 0.74rem;
      color: var(--subtle);
    }
    .skel-item {
      height: 280px;
      border-radius: 6px;
      background: linear-gradient(90deg, #f1f5f9 25%, #e2e8f0 50%, #f1f5f9 75%);
      background-size: 200% 100%;
      animation: shimmer 1.2s infinite;
    }
    @keyframes shimmer {
      from { background-position: 200% 0; }
      to { background-position: -200% 0; }
    }
    @media (max-width: 1120px) {
      .shelf-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      .cat-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    }
    @media (max-width: 760px) {
      .hero-slide { grid-template-columns: 1fr; padding: 1.5rem 2.25rem; text-align: center; }
      .hero-art img { width: 150px; height: 150px; }
      .hero-copy h1 { font-size: 1.55rem; }
      .trust-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .trust-strip div { border-right: none; }
      .shelf-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .cat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
  `,
})
export class HomeComponent implements OnInit, OnDestroy {
  protected readonly api = inject(ApiService);
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly categories = PRODUCT_CATEGORIES;
  readonly products = signal<Product[]>([]);
  readonly loading = signal(true);
  readonly activeSlide = signal(0);
  private timer?: ReturnType<typeof setInterval>;

  readonly slides: HeroSlide[] = [
    {
      badge: 'Big Savings Days',
      title: 'Up to 40% Off on Top Electronics',
      subtitle: 'Extra 10% instant discount with code EKART10 on mobiles, TVs & accessories.',
      cta: 'Shop Mobiles',
      category: 'Mobiles',
      gradient: 'linear-gradient(135deg, #1d4ed8 0%, #2874f0 55%, #0ea5e9 100%)',
      image: '/images/galaxy-s25-ultra.jpg',
    },
    {
      badge: 'Cinema at Home',
      title: '4K Smart & OLED TVs Fest',
      subtitle: 'Upgrade your living room with Dolby Vision & ultra-thin bezel displays.',
      cta: 'Explore TVs',
      category: 'TVs',
      gradient: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 60%, #2563eb 100%)',
      image: '/images/oled-tv-65.jpg',
    },
    {
      badge: 'Home & Cooling Sale',
      title: 'ACs, Refrigerators & Washers',
      subtitle: '5-star inverter cooling and energy-saving appliances with free delivery.',
      cta: "Shop AC's",
      category: "AC's",
      gradient: 'linear-gradient(135deg, #0f766e 0%, #0284c7 60%, #2874f0 100%)',
      image: '/images/split-ac.jpg',
    },
  ];

  readonly topDeals = computed(() =>
    [...this.products()].sort((a, b) => b.discountPercent - a.discountPercent).slice(0, 5)
  );

  readonly mobilesAndTvs = computed(() =>
    this.products().filter((p) => p.category === 'Mobiles' || p.category === 'TVs').slice(0, 5)
  );

  readonly appliances = computed(() =>
    this.products()
      .filter((p) => ['AC\'s', 'Refrigerators', 'Washing Machines', 'Fans'].includes(p.category))
      .slice(0, 5)
  );

  ngOnInit(): void {
    this.api.getProducts().subscribe({
      next: (list) => {
        this.products.set(list);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
    this.resume();
  }

  ngOnDestroy(): void {
    this.pause();
  }

  resume(): void {
    this.pause();
    this.timer = setInterval(() => this.next(), 4500);
  }

  pause(): void {
    if (this.timer) clearInterval(this.timer);
  }

  next(): void {
    this.activeSlide.update((i) => (i + 1) % this.slides.length);
  }

  prev(): void {
    this.activeSlide.update((i) => (i - 1 + this.slides.length) % this.slides.length);
  }

  categoryImage(cat: string): string {
    return (
      this.products().find((p) => p.category === cat && p.imageUrl)?.imageUrl ??
      '/images/wireless-mouse.jpg'
    );
  }

  countByCategory(cat: string): number {
    return this.products().filter((p) => p.category === cat).length;
  }

  toggleWish(p: Product, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.api.toggleWishlist(p.id).subscribe({
      next: (res) =>
        this.api.showToast(res.inWishlist ? 'Added to wishlist!' : 'Removed from wishlist.'),
      error: () => this.api.showToast('Could not update wishlist.', 'error'),
    });
  }

  addToCart(p: Product): void {
    if (!this.auth.requireMember(`Please register or sign in to add "${p.name}" to your cart and buy products.`)) {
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
