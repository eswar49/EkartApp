import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DashboardSummary } from '../../models';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, DatePipe, RouterLink],
  template: `
    <div class="card page-header">
      <div>
        <h1>Store Analytics Dashboard</h1>
        <p class="subtitle">Single round-trip ADO.NET snapshot from ShoppingDB.</p>
      </div>
      <div class="header-actions">
        <button class="btn btn-secondary btn-sm" (click)="load(true)">Refresh</button>
        <a routerLink="/products" class="btn btn-primary btn-sm">Manage Products</a>
      </div>
    </div>

    @if (loading()) {
      <div class="kpi-grid">
        @for (n of [1, 2, 3, 4, 5, 6]; track n) {
          <div class="card skeleton-card"></div>
        }
      </div>
    } @else if (data(); as d) {
      <section class="kpi-grid">
        <div class="card kpi-card">
          <div class="kpi-label">Total Revenue</div>
          <div class="kpi-value">{{ d.totalRevenue | currency: 'INR' : 'symbol' : '1.0-0' }}</div>
          <div class="kpi-meta">{{ d.totalOrders }} order(s)</div>
        </div>
        <div class="card kpi-card">
          <div class="kpi-label">Catalog Products</div>
          <div class="kpi-value">{{ d.totalProducts }}</div>
          <div class="kpi-meta">{{ d.totalStock }} total units</div>
        </div>
        <div class="card kpi-card">
          <div class="kpi-label">Inventory Value</div>
          <div class="kpi-value">{{ d.inventoryValue | currency: 'INR' : 'symbol' : '1.0-0' }}</div>
          <div class="kpi-meta">Across {{ d.categoryStats.length }} categories</div>
        </div>
        <div class="card kpi-card">
          <div class="kpi-label">Wishlist Saves</div>
          <div class="kpi-value">{{ d.wishlistCount }}</div>
          <div class="kpi-meta"><a routerLink="/wishlist" class="inline-link">View wishlist &rarr;</a></div>
        </div>
        <div class="card kpi-card">
          <div class="kpi-label">Active Cart</div>
          <div class="kpi-value">{{ d.cartItemCount }}</div>
          <div class="kpi-meta"><a routerLink="/cart" class="inline-link">View cart &rarr;</a></div>
        </div>
      </section>

      <section class="card cat-chart">
        <h2>Catalog Distribution by Category</h2>
        <div class="bars">
          @for (stat of d.categoryStats; track stat.category) {
            <a routerLink="/products" [queryParams]="{ category: stat.category }" class="bar-row">
              <span class="bar-label">{{ stat.category }}</span>
              <div class="bar-track">
                <div class="bar-fill" [style.width.%]="(stat.productCount / maxCatCount()) * 100"></div>
              </div>
              <span class="bar-val">{{ stat.productCount }} items &middot; {{ stat.totalStock }} units</span>
            </a>
          }
        </div>
      </section>

      <section class="panels-grid">
        <div class="card panel">
          <div class="panel-header">
            <h2>Low Stock Watch</h2>
            <a routerLink="/products" class="inline-link">All products</a>
          </div>
          <ul class="stock-list">
            @for (p of d.lowStockProducts; track p.id) {
              <li>
                <a [routerLink]="['/products', p.id]" class="stock-item">
                  <img [src]="p.imageUrl || '/images/wireless-mouse.jpg'" [alt]="p.name" class="thumb" loading="lazy" />
                  <div>
                    <div class="item-name">{{ p.name }}</div>
                    <div class="item-sub">{{ p.brand }} &middot; {{ p.category }}</div>
                  </div>
                </a>
                <span class="badge" [class.danger]="p.stock <= 4" [class.warn]="p.stock > 4 && p.stock <= 8">
                  {{ p.stock }} left
                </span>
              </li>
            }
          </ul>
        </div>

        <div class="card panel">
          <div class="panel-header">
            <h2>Recent Orders</h2>
            <a routerLink="/orders" class="inline-link">All orders</a>
          </div>
          @if (d.recentOrders.length === 0) {
            <p class="empty-inline">No orders placed yet.</p>
          } @else {
            <table>
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th class="text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                @for (o of d.recentOrders; track o.id) {
                  <tr>
                    <td><strong>#{{ o.id }}</strong></td>
                    <td>{{ o.customerName }}</td>
                    <td><span class="status-chip">{{ o.status }}</span></td>
                    <td class="muted">{{ o.createdAt | date: 'shortDate' }}</td>
                    <td class="text-right"><strong>{{ o.totalAmount | currency: 'INR' : 'symbol' : '1.0-0' }}</strong></td>
                  </tr>
                }
              </tbody>
            </table>
          }
        </div>
      </section>
    }
  `,
  styles: `
    .page-header {
      padding: 1rem 1.25rem;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
      margin-bottom: 1rem;
      flex-wrap: wrap;
    }
    .header-actions { display: flex; gap: 0.5rem; }
    h1 { margin: 0; font-size: 1.35rem; }
    .subtitle { margin: 0.15rem 0 0; color: var(--subtle); font-size: 0.85rem; }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 0.9rem;
      margin-bottom: 1rem;
    }
    .kpi-card { padding: 1rem 1.1rem; display: flex; flex-direction: column; gap: 0.25rem; }
    .kpi-label { font-size: 0.75rem; font-weight: 700; color: var(--subtle); text-transform: uppercase; letter-spacing: 0.04em; }
    .kpi-value { font-size: 1.45rem; font-weight: 800; }
    .kpi-meta { font-size: 0.8rem; color: var(--muted); }
    .inline-link { color: var(--fk-blue); text-decoration: none; font-size: 0.84rem; font-weight: 600; }
    .cat-chart { padding: 1.15rem 1.25rem; margin-bottom: 1rem; }
    .cat-chart h2 { margin: 0 0 0.85rem; font-size: 1.05rem; }
    .bars { display: flex; flex-direction: column; gap: 0.6rem; }
    .bar-row {
      display: grid;
      grid-template-columns: 150px 1fr 145px;
      align-items: center;
      gap: 0.85rem;
      text-decoration: none;
      color: inherit;
    }
    .bar-label { font-size: 0.86rem; font-weight: 600; }
    .bar-track { height: 12px; border-radius: 999px; background: #e8eef6; overflow: hidden; }
    .bar-fill { height: 100%; border-radius: 999px; background: linear-gradient(90deg, #2874f0, #0ea5e9); }
    .bar-val { font-size: 0.8rem; color: var(--subtle); text-align: right; }
    .panels-grid { display: grid; grid-template-columns: 1fr 1.15fr; gap: 1rem; }
    .panel { padding: 1.15rem 1.25rem; }
    .panel-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem; }
    .panel-header h2 { margin: 0; font-size: 1.05rem; }
    .stock-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 0.5rem; }
    .stock-list li {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
      padding-bottom: 0.5rem;
      border-bottom: 1px solid var(--border);
    }
    .stock-list li:last-child { border-bottom: none; padding-bottom: 0; }
    .stock-item { display: flex; align-items: center; gap: 0.65rem; text-decoration: none; color: inherit; min-width: 0; }
    .thumb { width: 42px; height: 42px; border-radius: 6px; object-fit: cover; background: #f4f6fa; }
    .item-name { font-weight: 600; font-size: 0.9rem; }
    .item-sub { font-size: 0.78rem; color: var(--subtle); }
    .badge { font-size: 0.74rem; font-weight: 700; padding: 0.18rem 0.5rem; border-radius: 999px; background: var(--fk-green-bg); color: var(--fk-green); }
    .badge.warn { background: var(--warning-bg); color: var(--warning); }
    .badge.danger { background: var(--danger-bg); color: var(--danger); }
    table { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
    th, td { padding: 0.58rem 0.45rem; text-align: left; border-bottom: 1px solid var(--border); }
    th { font-size: 0.74rem; text-transform: uppercase; color: var(--subtle); }
    tr:last-child td { border-bottom: none; }
    .status-chip { font-size: 0.72rem; font-weight: 700; background: #eff6ff; color: var(--fk-blue); padding: 0.12rem 0.45rem; border-radius: 999px; }
    .text-right { text-align: right; }
    .muted { color: var(--subtle); }
    .skeleton-card { height: 96px; background: #e2e8f0; }
    .empty-inline { color: var(--subtle); text-align: center; padding: 1.5rem 0; margin: 0; }
    @media (max-width: 1080px) {
      .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .panels-grid { grid-template-columns: 1fr; }
    }
    @media (max-width: 600px) {
      .bar-row { grid-template-columns: 110px 1fr 90px; }
    }
  `,
})
export class DashboardComponent implements OnInit {
  private readonly api = inject(ApiService);

  readonly data = signal<DashboardSummary | null>(null);
  readonly loading = signal(true);

  readonly maxCatCount = computed(() =>
    Math.max(1, ...(this.data()?.categoryStats.map((s) => s.productCount) ?? [1]))
  );

  ngOnInit(): void {
    this.load(false);
  }

  load(forceRefresh: boolean): void {
    if (forceRefresh || !this.api.dashboard()) this.loading.set(true);
    this.api.getDashboard(forceRefresh).subscribe({
      next: (d) => {
        this.data.set(d);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.api.showToast('Failed to load dashboard.', 'error');
      },
    });
  }
}
