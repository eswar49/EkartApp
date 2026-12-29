import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-register',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="auth-wrap">
      <div class="card auth-card">
        <div class="auth-side">
          <h1>Join Ekart!</h1>
          <p>Register as a <strong>Customer</strong> to shop &amp; buy, or as a <strong>Seller</strong> to list and manage your own products.</p>
          <div class="perk-list">
            <span>&#10003; Customer: cart, wishlist &amp; checkout</span>
            <span>&#10003; Seller: dedicated Seller Hub to add products</span>
            <span>&#10003; Encrypted PBKDF2 password storage</span>
          </div>
          <div class="brand-stamp">Ekart <strong>Plus &#10022;</strong></div>
        </div>

        <form class="auth-form" (ngSubmit)="submit()">
          <h2>Create your free account</h2>

          @if (error()) {
            <div class="error-box">{{ error() }}</div>
          }

          <div class="role-picker">
            <button
              type="button"
              class="role-opt"
              [class.active]="role === 'Customer'"
              (click)="role = 'Customer'"
            >
              <strong>Customer</strong>
              <span>Browse &amp; buy products</span>
            </button>
            <button
              type="button"
              class="role-opt"
              [class.active]="role === 'Seller'"
              (click)="role = 'Seller'"
            >
              <strong>Seller</strong>
              <span>Add &amp; manage inventory</span>
            </button>
          </div>

          <label>
            <span>Full Name *</span>
            <input type="text" [(ngModel)]="fullName" name="fullName" placeholder="e.g. Aarav Sharma" required minlength="2" maxlength="100" />
          </label>

          <label>
            <span>Email Address *</span>
            <input type="email" [(ngModel)]="email" name="email" placeholder="you@example.com" required maxlength="150" />
          </label>

          <label>
            <span>Phone Number (optional)</span>
            <input type="tel" [(ngModel)]="phone" name="phone" placeholder="e.g. 9876543210" maxlength="20" />
          </label>

          <div class="two-col">
            <label>
              <span>Password *</span>
              <input type="password" [(ngModel)]="password" name="password" placeholder="Min 6 chars" required minlength="6" />
            </label>
            <label>
              <span>Confirm Password *</span>
              <input type="password" [(ngModel)]="confirmPassword" name="confirmPassword" placeholder="Re-enter password" required />
            </label>
          </div>

          <button type="submit" class="btn btn-orange submit-btn" [disabled]="loading()">
            {{ loading() ? 'CREATING ACCOUNT...' : 'REGISTER AS ' + role.toUpperCase() }}
          </button>

          <div class="switch-link">
            Already registered?
            <a routerLink="/login" [queryParams]="{ returnUrl: returnUrl() }">Log in</a>
          </div>
          <a routerLink="/" class="back-home">&larr; Back to Ekart Store</a>
        </form>
      </div>
    </div>
  `,
  styles: `
    .auth-wrap { display: flex; justify-content: center; padding: 2rem 0.5rem 3rem; }
    .auth-card { width: 100%; max-width: 860px; display: grid; grid-template-columns: 300px 1fr; overflow: hidden; min-height: 520px; }
    .auth-side { background: linear-gradient(160deg, var(--fk-blue) 0%, var(--fk-blue-dark) 100%); color: #fff; padding: 2.25rem 1.75rem; display: flex; flex-direction: column; gap: 0.85rem; }
    .auth-side h1 { margin: 0; font-size: 1.8rem; }
    .auth-side p { margin: 0; color: rgba(255, 255, 255, 0.88); font-size: 0.92rem; line-height: 1.5; }
    .perk-list { margin-top: 0.65rem; display: flex; flex-direction: column; gap: 0.45rem; font-size: 0.86rem; color: #ccfbf1; }
    .brand-stamp { margin-top: auto; font-size: 1.25rem; font-weight: 800; font-style: italic; }
    .brand-stamp strong { color: var(--fk-yellow); }
    .auth-form { padding: 2rem 2.25rem; display: flex; flex-direction: column; gap: 0.8rem; justify-content: center; }
    .auth-form h2 { margin: 0 0 0.15rem; font-size: 1.25rem; }
    .role-picker { display: grid; grid-template-columns: 1fr 1fr; gap: 0.65rem; }
    .role-opt {
      display: flex; flex-direction: column; align-items: flex-start; gap: 0.15rem;
      padding: 0.7rem 0.85rem; border: 2px solid var(--border); border-radius: 6px;
      background: #fff; cursor: pointer; text-align: left;
    }
    .role-opt span { font-size: 0.76rem; color: var(--subtle); }
    .role-opt.active { border-color: var(--fk-blue); background: #f0fdfa; color: var(--fk-blue); }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; }
    .auth-form label { display: flex; flex-direction: column; gap: 0.25rem; font-size: 0.84rem; font-weight: 600; color: var(--muted); }
    input[type='email'], input[type='password'], input[type='tel'], input[type='text'] { width: 100%; padding: 0.56rem 0.75rem; border: 1px solid #d0d5dd; border-radius: 4px; font-size: 0.92rem; }
    .error-box { background: var(--danger-bg); color: var(--danger); border: 1px solid #fecaca; border-radius: 4px; padding: 0.6rem 0.8rem; font-size: 0.86rem; }
    .submit-btn { width: 100%; padding: 0.76rem; font-size: 0.95rem; margin-top: 0.25rem; }
    .switch-link { text-align: center; font-size: 0.88rem; color: var(--muted); margin-top: 0.25rem; }
    .switch-link a { color: var(--fk-blue); font-weight: 700; text-decoration: none; }
    .back-home { text-align: center; font-size: 0.84rem; color: var(--subtle); text-decoration: none; }
    .back-home:hover { color: var(--fk-blue); }
    @media (max-width: 720px) { .auth-card { grid-template-columns: 1fr; } .two-col { grid-template-columns: 1fr; } .auth-form { padding: 1.5rem; } }
  `,
})
export class RegisterComponent {
  private readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly error = signal('');
  readonly returnUrl = signal(this.route.snapshot.queryParamMap.get('returnUrl') || '');

  role: 'Customer' | 'Seller' = 'Customer';
  fullName = '';
  email = '';
  phone = '';
  password = '';
  confirmPassword = '';

  submit(): void {
    this.error.set('');
    if (!this.fullName.trim() || this.fullName.trim().length < 2) {
      this.error.set('Please enter your full name.');
      return;
    }
    if (!this.email.trim()) {
      this.error.set('Please enter a valid email address.');
      return;
    }
    if (this.password.length < 6) {
      this.error.set('Password must be at least 6 characters.');
      return;
    }
    if (this.password !== this.confirmPassword) {
      this.error.set('Passwords do not match.');
      return;
    }

    this.loading.set(true);
    this.auth
      .register({
        fullName: this.fullName.trim(),
        email: this.email.trim(),
        phone: this.phone.trim() || undefined,
        role: this.role,
        password: this.password,
      })
      .subscribe({
        next: (res) => {
          this.loading.set(false);
          this.api.getCart().subscribe({ error: () => {} });
          this.api.showToast(`Welcome, ${res.user.fullName}! Registered as ${res.user.role}.`);
          if (res.user.role === 'Seller') {
            this.router.navigate(['/seller']);
          } else {
            this.router.navigateByUrl(this.returnUrl() || '/');
          }
        },
        error: (err) => {
          this.loading.set(false);
          this.error.set(err?.error?.message || 'Registration failed.');
        },
      });
  }
}
