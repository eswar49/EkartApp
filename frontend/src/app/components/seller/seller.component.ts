import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CATEGORY_IMAGES, PRODUCT_CATEGORIES, Product, ProductCategory, SellerSummary } from '../../models';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-seller',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, FormsModule],
  template: `
    <div class="seller-banner card">
      <div>
        <span class="portal-badge">Seller Hub</span>
        <h1>Welcome, {{ auth.currentUser()?.fullName }}</h1>
        <p>Add new products, update pricing &amp; stock, and manage your Ekart catalog.</p>
      </div>
      <div class="banner-actions">
        <button class="btn btn-secondary btn-sm" (click)="load()">Refresh</button>
        <button class="btn btn-orange" (click)="toggleForm()">
          {{ showForm() ? 'Close Form' : '+ Add New Product' }}
        </button>
      </div>
    </div>

    @if (summary(); as s) {
      <section class="kpi-grid">
        <div class="card kpi">
          <span>My Products</span>
          <strong>{{ s.totalProducts }}</strong>
        </div>
        <div class="card kpi">
          <span>Total Stock</span>
          <strong>{{ s.totalStock }}</strong>
        </div>
        <div class="card kpi">
          <span>Inventory Value</span>
          <strong>{{ s.inventoryValue | currency: 'INR' : 'symbol' : '1.0-0' }}</strong>
        </div>
        <div class="card kpi warn">
          <span>Low Stock (&le;5)</span>
          <strong>{{ s.lowStockCount }}</strong>
        </div>
        <div class="card kpi danger">
          <span>Out of Stock</span>
          <strong>{{ s.outOfStockCount }}</strong>
        </div>
      </section>
    }

    @if (showForm()) {
      <form class="card product-form" (ngSubmit)="saveProduct()">
        <h2>{{ editingId() ? 'Edit Product' : 'Add Product (Seller Only)' }}</h2>
        <div class="form-grid">
          <label>
            <span>Product Name *</span>
            <input type="text" [(ngModel)]="form.name" name="name" placeholder="e.g. OnePlus Nord CE" required maxlength="100" />
          </label>
          <label>
            <span>Brand *</span>
            <input type="text" [(ngModel)]="form.brand" name="brand" placeholder="e.g. OnePlus" required maxlength="60" />
          </label>
          <label>
            <span>Category *</span>
            <select [(ngModel)]="form.category" name="category" (ngModelChange)="onCategoryChange($event)" required>
              @for (cat of categories; track cat) {
                <option [value]="cat">{{ cat }}</option>
              }
            </select>
          </label>
          <label>
            <span>Selling Price (&#8377;) *</span>
            <input type="number" [(ngModel)]="form.price" name="price" min="0" step="1" required />
          </label>
          <label>
            <span>MRP / Original Price (&#8377;)</span>
            <input type="number" [(ngModel)]="form.originalPrice" name="originalPrice" min="0" step="1" />
          </label>
          <label>
            <span>Stock *</span>
            <input type="number" [(ngModel)]="form.stock" name="stock" min="0" step="1" required />
          </label>
          <label class="full-span">
            <span>Image URL (auto-filled by category, or paste your own)</span>
            <input type="text" [(ngModel)]="form.imageUrl" name="imageUrl" maxlength="300" />
          </label>
          <label class="full-span">
            <span>Description</span>
            <textarea [(ngModel)]="form.description" name="description" rows="2" maxlength="500"></textarea>
          </label>
        </div>
        <div class="form-actions">
          <button type="submit" class="btn btn-orange">{{ editingId() ? 'Save Changes' : 'Publish Product' }}</button>
          <button type="button" class="btn btn-secondary" (click)="resetForm()">Cancel</button>
        </div>
      </form>
    }

    <section class="card table-card">
      <div class="table-head">
        <h2>My Listed Products</h2>
      </div>
      @if (loading()) {
        <p class="empty">Loading your inventory...</p>
      } @else if (!summary() || summary()!.products.length === 0) {
        <div class="empty">
          <p>You haven't listed any products yet.</p>
          <button class="btn btn-orange btn-sm" (click)="toggleForm()">+ Add Your First Product</button>
        </div>
      } @else {
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>Price</th>
                <th>Stock</th>
                <th class="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (p of summary()!.products; track p.id) {
                <tr>
                  <td>
                    <div class="prod-cell">
                      <img [src]="p.imageUrl || '/images/wireless-mouse.jpg'" [alt]="p.name" class="thumb" loading="lazy" />
                      <div>
                        <strong>{{ p.name }}</strong>
                        <div class="sub">{{ p.brand }}</div>
                      </div>
                    </div>
                  </td>
                  <td><span class="cat-chip">{{ p.category }}</span></td>
                  <td>
                    <strong>{{ p.price | currency: 'INR' : 'symbol' : '1.0-0' }}</strong>
                    @if (p.originalPrice && p.originalPrice > p.price) {
                      <div class="mrp-strike">{{ p.originalPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</div>
                    }
                  </td>
                  <td>
                    <span class="stock-pill" [class.low]="p.stock > 0 && p.stock <= 5" [class.out]="p.stock === 0">
                      {{ p.stock === 0 ? 'Out of stock' : p.stock + ' units' }}
                    </span>
                  </td>
                  <td class="text-right">
                    <div class="row-actions">
                      <button class="btn btn-secondary btn-sm" (click)="startEdit(p)">Edit</button>
                      <button class="btn btn-danger btn-sm" (click)="deleteProduct(p)">Delete</button>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `,
  styles: `
    .seller-banner {
      padding: 1.35rem 1.5rem; margin-bottom: 1rem; color: #fff; border: none;
      background: linear-gradient(135deg, #b45309 0%, #d97706 60%, #f59e0b 100%);
      display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap;
    }
    .portal-badge { display: inline-block; background: rgba(0, 0, 0, 0.25); color: #fef3c7; font-size: 0.72rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; padding: 0.18rem 0.55rem; border-radius: 999px; margin-bottom: 0.35rem; }
    .seller-banner h1 { margin: 0 0 0.2rem; font-size: 1.5rem; }
    .seller-banner p { margin: 0; color: rgba(255, 255, 255, 0.9); font-size: 0.9rem; }
    .banner-actions { display: flex; gap: 0.55rem; }
    .kpi-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 0.9rem; margin-bottom: 1rem; }
    .kpi { padding: 1rem; display: flex; flex-direction: column; gap: 0.2rem; }
    .kpi span { font-size: 0.74rem; font-weight: 700; color: var(--subtle); text-transform: uppercase; }
    .kpi strong { font-size: 1.45rem; }
    .kpi.warn strong { color: var(--warning); }
    .kpi.danger strong { color: var(--danger); }
    .product-form { padding: 1.25rem; margin-bottom: 1rem; border-left: 4px solid #d97706; }
    .product-form h2 { margin: 0 0 0.9rem; font-size: 1.1rem; }
    .form-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.85rem; }
    .full-span { grid-column: 1 / -1; }
    .form-grid label { display: flex; flex-direction: column; gap: 0.25rem; font-size: 0.82rem; font-weight: 600; color: var(--muted); }
    .form-actions { display: flex; gap: 0.5rem; margin-top: 1rem; }
    .table-card { padding: 0; overflow: hidden; }
    .table-head { padding: 1rem 1.25rem; border-bottom: 1px solid var(--border); }
    .table-head h2 { margin: 0; font-size: 1.08rem; }
    .table-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
    th, td { padding: 0.8rem 1rem; text-align: left; border-bottom: 1px solid var(--border); }
    th { font-size: 0.75rem; text-transform: uppercase; color: var(--subtle); background: #fafbfd; }
    tr:last-child td { border-bottom: none; }
    .prod-cell { display: flex; align-items: center; gap: 0.75rem; }
    .thumb { width: 46px; height: 46px; border-radius: 6px; object-fit: cover; border: 1px solid var(--border); background: #f4f6fa; }
    .sub { font-size: 0.78rem; color: var(--subtle); }
    .cat-chip { background: #f1f5f9; font-size: 0.76rem; font-weight: 600; padding: 0.16rem 0.5rem; border-radius: 999px; }
    .stock-pill { font-size: 0.76rem; font-weight: 700; padding: 0.18rem 0.55rem; border-radius: 999px; background: var(--fk-green-bg); color: var(--fk-green); }
    .stock-pill.low { background: var(--warning-bg); color: var(--warning); }
    .stock-pill.out { background: var(--danger-bg); color: var(--danger); }
    .text-right { text-align: right; }
    .row-actions { display: inline-flex; gap: 0.4rem; }
    .empty { text-align: center; color: var(--muted); padding: 2rem; }
    @media (max-width: 960px) { .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } .form-grid { grid-template-columns: 1fr; } }
  `,
})
export class SellerComponent implements OnInit {
  private readonly api = inject(ApiService);
  protected readonly auth = inject(AuthService);

  readonly categories = PRODUCT_CATEGORIES;
  readonly summary = signal<SellerSummary | null>(null);
  readonly loading = signal(true);
  readonly showForm = signal(false);
  readonly editingId = signal<number | null>(null);

  form = this.defaultForm();

  private defaultForm() {
    return {
      name: '',
      brand: '',
      category: 'Mobiles' as ProductCategory,
      price: 0,
      originalPrice: 0,
      stock: 10,
      imageUrl: CATEGORY_IMAGES.Mobiles,
      description: '',
    };
  }

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.getSellerSummary().subscribe({
      next: (s) => {
        this.summary.set(s);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.api.showToast(err?.error?.message || 'Failed to load seller hub.', 'error');
      },
    });
  }

  toggleForm(): void {
    if (this.showForm()) {
      this.resetForm();
    } else {
      this.form = this.defaultForm();
      this.showForm.set(true);
    }
  }

  onCategoryChange(cat: ProductCategory): void {
    if (!this.editingId()) {
      this.form.imageUrl = CATEGORY_IMAGES[cat] ?? '/images/wireless-mouse.jpg';
    }
  }

  startEdit(p: Product): void {
    this.editingId.set(p.id);
    this.form = {
      name: p.name,
      brand: p.brand,
      category: p.category as ProductCategory,
      price: p.price,
      originalPrice: p.originalPrice ?? p.price,
      stock: p.stock,
      imageUrl: p.imageUrl ?? '',
      description: p.description ?? '',
    };
    this.showForm.set(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  resetForm(): void {
    this.editingId.set(null);
    this.form = this.defaultForm();
    this.showForm.set(false);
  }

  saveProduct(): void {
    const payload = {
      name: this.form.name.trim(),
      brand: this.form.brand.trim() || 'Ekart',
      category: this.form.category,
      price: Number(this.form.price),
      originalPrice: Number(this.form.originalPrice) > 0 ? Number(this.form.originalPrice) : null,
      rating: 4.5,
      reviewCount: 0,
      stock: Number(this.form.stock),
      imageUrl: this.form.imageUrl.trim() || null,
      description: this.form.description.trim() || null,
      isFeatured: false,
    };

    if (!payload.name) {
      this.api.showToast('Product name is required.', 'error');
      return;
    }

    const id = this.editingId();
    const onSuccess = () => {
      this.api.showToast(id ? 'Product updated.' : 'Product published to Ekart store!');
      this.resetForm();
      this.load();
    };
    const onError = (err: { error?: { message?: string } }) => {
      this.api.showToast(err?.error?.message || 'Failed to save product.', 'error');
    };

    if (id) {
      this.api.updateProduct(id, payload).subscribe({ next: onSuccess, error: onError });
    } else {
      this.api.createProduct(payload).subscribe({ next: onSuccess, error: onError });
    }
  }

  deleteProduct(p: Product): void {
    if (!confirm(`Delete "${p.name}" from the store?`)) return;
    this.api.deleteProduct(p.id).subscribe({
      next: () => {
        this.api.showToast('Product deleted.');
        this.load();
      },
      error: (err) => this.api.showToast(err?.error?.message || 'Could not delete product.', 'error'),
    });
  }
}
