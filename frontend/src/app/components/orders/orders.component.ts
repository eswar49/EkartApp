import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Order } from '../../models';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-orders',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, DatePipe, RouterLink],
  template: `
    <div class="card header-bar">
      <div>
        <h1>My Orders &amp; Tracking</h1>
        <p class="subtitle">Track live order status from confirmation to delivery.</p>
      </div>
      <a routerLink="/products" class="btn btn-primary btn-sm">Shop More</a>
    </div>

    @if (loading()) {
      <div class="card empty">Loading orders...</div>
    } @else if (orders().length === 0) {
      <div class="card empty">No orders placed yet.</div>
    } @else {
      <div class="orders-list">
        @for (order of orders(); track order.id) {
          <div class="card order-card">
            <div class="order-header">
              <div>
                <strong>Order #{{ order.id }}</strong>
                <span class="meta"> &middot; {{ order.customerName }}</span>
                @if (order.shippingAddress) {
                  <div class="address">&#128205; {{ order.shippingAddress }}</div>
                }
              </div>
              <div class="order-right">
                <span
                  class="status-pill"
                  [class.packed]="order.status === 'Packed'"
                  [class.shipped]="order.status === 'Shipped'"
                  [class.delivered]="order.status === 'Delivered'"
                  [class.cancelled]="order.status === 'Cancelled'"
                >
                  {{ order.status }}
                </span>
                <span class="meta">{{ order.createdAt | date: 'mediumDate' }}</span>
                <strong class="total">{{ order.totalAmount | currency: 'INR' : 'symbol' : '1.0-0' }}</strong>
              </div>
            </div>

            <!-- Order Tracking Stepper -->
            @if (order.status === 'Cancelled') {
              <div class="cancelled-banner">
                &#10005; This order was cancelled.
              </div>
            } @else {
              <div class="tracker" aria-label="Order tracking progress">
                @for (step of trackingSteps; track step.key; let i = $index) {
                  <div
                    class="track-step"
                    [class.done]="isStepDone(order.status, i)"
                    [class.current]="isStepCurrent(order.status, i)"
                  >
                    <div class="step-dot">
                      @if (isStepDone(order.status, i)) {
                        &#10003;
                      } @else {
                        {{ i + 1 }}
                      }
                    </div>
                    <div class="step-label">{{ step.label }}</div>
                  </div>
                }
                <div class="track-line">
                  <div class="track-progress" [style.width.%]="progressPercent(order.status)"></div>
                </div>
              </div>
            }

            <ul class="items">
              @for (item of order.items; track item.id) {
                <li>
                  <span>{{ item.productName }} &times; {{ item.quantity }}</span>
                  <span>{{ item.lineTotal | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
                </li>
              }
              @if (order.discountAmount > 0) {
                <li class="coupon-line">
                  <span>Coupon Discount ({{ order.couponCode }})</span>
                  <span>&minus;{{ order.discountAmount | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
                </li>
              }
            </ul>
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
    .orders-list { display: flex; flex-direction: column; gap: 1rem; }
    .order-card { padding: 1.15rem 1.25rem; }
    .order-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 1rem;
      flex-wrap: wrap;
      padding-bottom: 0.75rem;
      border-bottom: 1px solid var(--border);
    }
    .address { font-size: 0.8rem; color: var(--subtle); margin-top: 0.2rem; }
    .order-right { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
    .status-pill {
      font-size: 0.74rem;
      font-weight: 700;
      padding: 0.18rem 0.6rem;
      border-radius: 999px;
      background: #ccfbf1;
      color: var(--fk-blue);
    }
    .status-pill.packed { background: #e0e7ff; color: #3730a3; }
    .status-pill.shipped { background: var(--warning-bg); color: var(--warning); }
    .status-pill.delivered { background: var(--fk-green-bg); color: var(--fk-green); }
    .status-pill.cancelled { background: var(--danger-bg); color: var(--danger); }
    .meta { color: var(--subtle); font-size: 0.86rem; }
    .total { font-size: 1.12rem; }

    /* Tracking Stepper */
    .tracker {
      position: relative;
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      padding: 1.15rem 0 0.85rem;
      border-bottom: 1px solid var(--border);
    }
    .track-line {
      position: absolute;
      top: calc(1.15rem + 14px);
      left: 12.5%;
      right: 12.5%;
      height: 4px;
      background: #e2e8f0;
      border-radius: 999px;
      z-index: 0;
    }
    .track-progress {
      height: 100%;
      background: var(--fk-green);
      border-radius: 999px;
      transition: width 0.35s ease;
    }
    .track-step {
      position: relative;
      z-index: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.38rem;
      text-align: center;
    }
    .step-dot {
      width: 30px;
      height: 30px;
      border-radius: 50%;
      background: #fff;
      border: 2px solid #cbd5e1;
      color: var(--subtle);
      font-size: 0.78rem;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .track-step.done .step-dot {
      background: var(--fk-green);
      border-color: var(--fk-green);
      color: #fff;
    }
    .track-step.current .step-dot {
      box-shadow: 0 0 0 4px rgba(56, 142, 60, 0.2);
    }
    .step-label {
      font-size: 0.78rem;
      font-weight: 600;
      color: var(--subtle);
    }
    .track-step.done .step-label { color: var(--fk-green); }
    .track-step.current .step-label { color: #0f172a; font-weight: 700; }

    .cancelled-banner {
      margin: 0.75rem 0;
      padding: 0.6rem 0.9rem;
      border-radius: 6px;
      background: var(--danger-bg);
      color: var(--danger);
      font-size: 0.86rem;
      font-weight: 700;
    }

    .items {
      list-style: none;
      padding: 0;
      margin: 0.8rem 0 0;
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      font-size: 0.9rem;
    }
    .items li { display: flex; justify-content: space-between; }
    .coupon-line { color: var(--fk-green); font-weight: 600; }
    .empty { padding: 2.5rem; text-align: center; color: var(--muted); }
  `,
})
export class OrdersComponent implements OnInit {
  private readonly api = inject(ApiService);

  readonly orders = signal<Order[]>([]);
  readonly loading = signal(true);

  readonly trackingSteps = [
    { key: 'Confirmed', label: 'Order Placed' },
    { key: 'Packed', label: 'Packed' },
    { key: 'Shipped', label: 'Shipped' },
    { key: 'Delivered', label: 'Delivered' },
  ];

  private statusIndex(status: string): number {
    const idx = this.trackingSteps.findIndex(
      (s) => s.key.toLowerCase() === (status || '').toLowerCase()
    );
    return idx >= 0 ? idx : 0;
  }

  isStepDone(status: string, stepIndex: number): boolean {
    return stepIndex <= this.statusIndex(status);
  }

  isStepCurrent(status: string, stepIndex: number): boolean {
    return stepIndex === this.statusIndex(status);
  }

  progressPercent(status: string): number {
    const idx = this.statusIndex(status);
    return (idx / (this.trackingSteps.length - 1)) * 100;
  }

  ngOnInit(): void {
    this.api.getOrders().subscribe({
      next: (list) => {
        this.orders.set(list);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.api.showToast('Failed to load orders.', 'error');
      },
    });
  }
}
