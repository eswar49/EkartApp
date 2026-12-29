import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DashboardSummary, Order, Product, User, UserRole } from '../../models';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-admin',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, DatePipe, FormsModule, RouterLink],
  template: `
    <div class="admin-banner card">
      <div>
        <span class="portal-badge">Admin Console</span>
        <h1>Platform Overview &amp; Controls</h1>
        <p>Manage users &amp; roles, update order statuses, monitor revenue, and moderate the catalog.</p>
      </div>
      <button class="btn btn-secondary btn-sm" (click)="refreshAll()">Refresh All</button>
    </div>

    <div class="tab-bar card">
      <button [class.active]="tab() === 'overview'" (click)="tab.set('overview')">Overview</button>
      <button [class.active]="tab() === 'users'" (click)="selectTab('users')">Users ({{ users().length }})</button>
      <button [class.active]="tab() === 'orders'" (click)="selectTab('orders')">Orders ({{ orders().length }})</button>
      <button [class.active]="tab() === 'catalog'" (click)="selectTab('catalog')">Catalog Moderation ({{ catalog().length }})</button>
    </div>

    @if (tab() === 'overview') {
      @if (dashboard(); as d) {
        <section class="kpi-grid">
          <div class="card kpi"><span>Total Revenue</span><strong>{{ d.totalRevenue | currency: 'INR' : 'symbol' : '1.0-0' }}</strong></div>
          <div class="card kpi"><span>Total Users</span><strong>{{ d.totalUsers }}</strong><em>{{ d.totalSellers }} seller(s)</em></div>
          <div class="card kpi"><span>Total Orders</span><strong>{{ d.totalOrders }}</strong></div>
          <div class="card kpi"><span>Catalog Products</span><strong>{{ d.totalProducts }}</strong><em>{{ d.totalStock }} units</em></div>
          <div class="card kpi"><span>Inventory Value</span><strong>{{ d.inventoryValue | currency: 'INR' : 'symbol' : '1.0-0' }}</strong></div>
          <div class="card kpi"><span>Wishlist Saves</span><strong>{{ d.wishlistCount }}</strong></div>
        </section>

        <section class="panels">
          <div class="card panel">
            <h2>Category Distribution</h2>
            <div class="bars">
              @for (s of d.categoryStats; track s.category) {
                <div class="bar-row">
                  <span class="bar-label">{{ s.category }}</span>
                  <div class="bar-track">
                    <div class="bar-fill" [style.width.%]="(s.productCount / maxCat()) * 100"></div>
                  </div>
                  <span class="bar-val">{{ s.productCount }} items</span>
                </div>
              }
            </div>
          </div>

          <div class="card panel">
            <h2>Low Stock Watch</h2>
            <ul class="stock-list">
              @for (p of d.lowStockProducts; track p.id) {
                <li>
                  <div class="prod-cell">
                    <img [src]="p.imageUrl || '/images/wireless-mouse.jpg'" [alt]="p.name" class="thumb" />
                    <div>
                      <strong>{{ p.name }}</strong>
                      <div class="sub">{{ p.category }} &middot; {{ p.sellerName || 'Unassigned' }}</div>
                    </div>
                  </div>
                  <span class="stock-badge">{{ p.stock }} left</span>
                </li>
              }
            </ul>
          </div>
        </section>
      } @else {
        <div class="card empty">Loading overview...</div>
      }
    }

    @if (tab() === 'users') {
      <div class="card table-card">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Role</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody>
              @for (u of users(); track u.id) {
                <tr>
                  <td>#{{ u.id }}</td>
                  <td><strong>{{ u.fullName }}</strong></td>
                  <td>{{ u.email }}</td>
                  <td>{{ u.phone || '—' }}</td>
                  <td>
                    <select
                      [ngModel]="u.role"
                      (ngModelChange)="changeRole(u, $event)"
                      class="role-select"
                    >
                      <option value="Customer">Customer</option>
                      <option value="Seller">Seller</option>
                      <option value="Admin">Admin</option>
                    </select>
                  </td>
                  <td class="sub">{{ u.createdAt | date: 'mediumDate' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    }

    @if (tab() === 'orders') {
      <div class="card table-card">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Total</th>
                <th>Status</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              @for (o of orders(); track o.id) {
                <tr>
                  <td><strong>#{{ o.id }}</strong></td>
                  <td>
                    <strong>{{ o.customerName }}</strong>
                    @if (o.shippingAddress) {
                      <div class="sub">{{ o.shippingAddress }}</div>
                    }
                  </td>
                  <td>{{ o.items.length }} line(s)</td>
                  <td><strong>{{ o.totalAmount | currency: 'INR' : 'symbol' : '1.0-0' }}</strong></td>
                  <td>
                    <select
                      [ngModel]="o.status"
                      (ngModelChange)="changeOrderStatus(o, $event)"
                      class="role-select"
                    >
                      <option value="Confirmed">Confirmed</option>
                      <option value="Packed">Packed</option>
                      <option value="Shipped">Shipped</option>
                      <option value="Delivered">Delivered</option>
                      <option value="Cancelled">Cancelled</option>
                    </select>
                  </td>
                  <td class="sub">{{ o.createdAt | date: 'mediumDate' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    }

    @if (tab() === 'catalog') {
      <div class="card table-card">
        <div class="moderation-note">
          Admins can review and remove products for policy moderation. <strong>Only Sellers can add new products.</strong>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>Seller</th>
                <th>Price</th>
                <th>Stock</th>
                <th class="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              @for (p of catalog(); track p.id) {
                <tr>
                  <td>
                    <a [routerLink]="['/products', p.id]" class="prod-cell link">
                      <img [src]="p.imageUrl || '/images/wireless-mouse.jpg'" [alt]="p.name" class="thumb" loading="lazy" />
                      <div>
                        <strong>{{ p.name }}</strong>
                        <div class="sub">{{ p.brand }}</div>
                      </div>
                    </a>
                  </td>
                  <td>{{ p.category }}</td>
                  <td>{{ p.sellerName || 'Unassigned' }}</td>
                  <td><strong>{{ p.price | currency: 'INR' : 'symbol' : '1.0-0' }}</strong></td>
                  <td>{{ p.stock }}</td>
                  <td class="text-right">
                    <button class="btn btn-danger btn-sm" (click)="removeProduct(p)">Remove</button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    }
  `,
  styles: `
    .admin-banner {
      padding: 1.35rem 1.5rem; margin-bottom: 1rem; color: #fff; border: none;
      background: linear-gradient(135deg, #312e81 0%, #5b21b6 60%, #7c3aed 100%);
      display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap;
    }
    .portal-badge { display: inline-block; background: rgba(255, 255, 255, 0.2); color: #fde68a; font-size: 0.72rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; padding: 0.18rem 0.55rem; border-radius: 999px; margin-bottom: 0.35rem; }
    .admin-banner h1 { margin: 0 0 0.2rem; font-size: 1.5rem; }
    .admin-banner p { margin: 0; color: rgba(255, 255, 255, 0.88); font-size: 0.9rem; }
    .tab-bar { display: flex; gap: 0.35rem; padding: 0.5rem; margin-bottom: 1rem; overflow-x: auto; }
    .tab-bar button { background: none; border: none; padding: 0.55rem 1rem; border-radius: 6px; font-weight: 600; font-size: 0.88rem; color: var(--muted); cursor: pointer; white-space: nowrap; }
    .tab-bar button:hover { background: #f1f5f9; }
    .tab-bar button.active { background: #5b21b6; color: #fff; }
    .kpi-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.9rem; margin-bottom: 1rem; }
    .kpi { padding: 1rem 1.15rem; display: flex; flex-direction: column; gap: 0.2rem; }
    .kpi span { font-size: 0.74rem; font-weight: 700; color: var(--subtle); text-transform: uppercase; }
    .kpi strong { font-size: 1.55rem; }
    .kpi em { font-style: normal; font-size: 0.78rem; color: var(--muted); }
    .panels { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
    .panel { padding: 1.15rem 1.25rem; }
    .panel h2 { margin: 0 0 0.85rem; font-size: 1.05rem; }
    .bars { display: flex; flex-direction: column; gap: 0.65rem; }
    .bar-row { display: grid; grid-template-columns: 135px 1fr 70px; gap: 0.75rem; align-items: center; }
    .bar-label { font-size: 0.84rem; font-weight: 600; }
    .bar-track { height: 11px; border-radius: 999px; background: #ede9fe; overflow: hidden; }
    .bar-fill { height: 100%; border-radius: 999px; background: linear-gradient(90deg, #5b21b6, #8b5cf6); }
    .bar-val { font-size: 0.78rem; color: var(--subtle); text-align: right; }
    .stock-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 0.55rem; }
    .stock-list li { display: flex; justify-content: space-between; align-items: center; padding-bottom: 0.5rem; border-bottom: 1px solid var(--border); }
    .stock-list li:last-child { border-bottom: none; padding-bottom: 0; }
    .prod-cell { display: flex; align-items: center; gap: 0.65rem; }
    .prod-cell.link { text-decoration: none; color: inherit; }
    .thumb { width: 42px; height: 42px; border-radius: 6px; object-fit: cover; background: #f4f6fa; }
    .sub { font-size: 0.78rem; color: var(--subtle); }
    .stock-badge { font-size: 0.74rem; font-weight: 700; background: var(--warning-bg); color: var(--warning); padding: 0.16rem 0.5rem; border-radius: 999px; }
    .table-card { padding: 0; overflow: hidden; }
    .moderation-note { padding: 0.75rem 1rem; background: #f5f3ff; color: #4c1d95; font-size: 0.84rem; border-bottom: 1px solid #ddd6fe; }
    .table-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
    th, td { padding: 0.72rem 0.9rem; text-align: left; border-bottom: 1px solid var(--border); }
    th { font-size: 0.74rem; text-transform: uppercase; color: var(--subtle); background: #fafbfd; }
    tr:last-child td { border-bottom: none; }
    .role-select { width: auto; min-width: 120px; padding: 0.34rem 0.5rem; font-size: 0.82rem; }
    .text-right { text-align: right; }
    .empty { padding: 2rem; text-align: center; color: var(--muted); }
    @media (max-width: 900px) { .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } .panels { grid-template-columns: 1fr; } }
  `,
})
export class AdminComponent implements OnInit {
  private readonly api = inject(ApiService);

  readonly tab = signal<'overview' | 'users' | 'orders' | 'catalog'>('overview');
  readonly dashboard = signal<DashboardSummary | null>(null);
  readonly users = signal<User[]>([]);
  readonly orders = signal<Order[]>([]);
  readonly catalog = signal<Product[]>([]);

  readonly maxCat = computed(() =>
    Math.max(1, ...(this.dashboard()?.categoryStats.map((s) => s.productCount) ?? [1]))
  );

  ngOnInit(): void {
    this.refreshAll();
  }

  selectTab(next: 'users' | 'orders' | 'catalog'): void {
    this.tab.set(next);
  }

  refreshAll(): void {
    this.api.getDashboard(true).subscribe({
      next: (d) => this.dashboard.set(d),
      error: (err) => this.api.showToast(err?.error?.message || 'Failed to load overview.', 'error'),
    });
    this.api.getAdminUsers().subscribe({ next: (u) => this.users.set(u) });
    this.api.getAdminOrders().subscribe({ next: (o) => this.orders.set(o) });
    this.api.getAdminProducts().subscribe({ next: (p) => this.catalog.set(p) });
  }

  changeRole(user: User, role: UserRole): void {
    this.api.updateUserRole(user.id, role).subscribe({
      next: () => {
        user.role = role;
        this.api.showToast(`${user.fullName} is now ${role}.`);
        this.api.getDashboard(true).subscribe((d) => this.dashboard.set(d));
      },
      error: (err) => this.api.showToast(err?.error?.message || 'Could not update role.', 'error'),
    });
  }

  changeOrderStatus(order: Order, status: string): void {
    this.api.updateOrderStatus(order.id, status).subscribe({
      next: () => {
        order.status = status;
        this.api.showToast(`Order #${order.id} marked ${status}.`);
      },
      error: (err) => this.api.showToast(err?.error?.message || 'Could not update order.', 'error'),
    });
  }

  removeProduct(p: Product): void {
    if (!confirm(`Remove "${p.name}" from the platform?`)) return;
    this.api.deleteProduct(p.id).subscribe({
      next: () => {
        this.api.showToast('Product removed.');
        this.refreshAll();
      },
      error: (err) => this.api.showToast(err?.error?.message || 'Could not remove product.', 'error'),
    });
  }
}
