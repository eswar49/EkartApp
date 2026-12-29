import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="auth-wrap">
      <div class="card auth-card">
        <div class="auth-side">
          <h1>Login</h1>
          <p>Sign in as a <strong>Customer</strong>, <strong>Seller</strong>, or <strong>Admin</strong> to open your workspace.</p>
          <div class="demo-box">
            <div class="demo-title">Demo Portal Accounts</div>
            <button type="button" class="demo-btn" (click)="fill('seller@ekart.local', 'Seller@123')">
              <strong>Seller</strong> &middot; seller&#64;ekart.local
            </button>
            <button type="button" class="demo-btn" (click)="fill('admin@ekart.local', 'Admin@123')">
              <strong>Admin</strong> &middot; admin&#64;ekart.local
            </button>
          </div>
          <div class="brand-stamp">Ekart <strong>Plus &#10022;</strong></div>
        </div>

        <form class="auth-form" (ngSubmit)="submit()">
          <h2>Sign in to your account</h2>

          @if (error()) {
            <div class="error-box">{{ error() }}</div>
          }

          <label>
            <span>Email Address</span>
            <input type="email" [(ngModel)]="email" name="email" placeholder="you@example.com" required autocomplete="email" />
          </label>

          <label>
            <span>Password</span>
            <input type="password" [(ngModel)]="password" name="password" placeholder="Enter your password" required autocomplete="current-password" />
          </label>

          <button type="submit" class="btn btn-orange submit-btn" [disabled]="loading()">
            {{ loading() ? 'SIGNING IN...' : 'LOGIN' }}
          </button>

          <div class="switch-link">
            New to Ekart?
            <a routerLink="/register" [queryParams]="{ returnUrl: returnUrl() }">Create a Customer or Seller account</a>
          </div>
          <a routerLink="/" class="back-home">&larr; Back to Ekart Store</a>
        </form>
      </div>
    </div>
  `,
  styles: `
    .auth-wrap { display: flex; justify-content: center; padding: 2rem 0.5rem 3rem; }
    .auth-card { width: 100%; max-width: 820px; display: grid; grid-template-columns: 320px 1fr; overflow: hidden; min-height: 440px; }
    .auth-side { background: linear-gradient(160deg, var(--fk-blue) 0%, var(--fk-blue-dark) 100%); color: #fff; padding: 2.15rem 1.65rem; display: flex; flex-direction: column; gap: 0.85rem; }
    .auth-side h1 { margin: 0; font-size: 1.85rem; }
    .auth-side p { margin: 0; color: rgba(255, 255, 255, 0.88); font-size: 0.92rem; line-height: 1.5; }
    .demo-box { margin-top: 0.5rem; background: rgba(255, 255, 255, 0.12); border: 1px solid rgba(255, 255, 255, 0.25); border-radius: 8px; padding: 0.75rem; display: flex; flex-direction: column; gap: 0.45rem; }
    .demo-title { font-size: 0.72rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em; color: var(--fk-yellow); }
    .demo-btn { background: rgba(255, 255, 255, 0.14); border: 1px solid rgba(255, 255, 255, 0.3); color: #fff; padding: 0.45rem 0.65rem; border-radius: 5px; font-size: 0.8rem; text-align: left; cursor: pointer; }
    .demo-btn:hover { background: rgba(255, 255, 255, 0.24); }
    .brand-stamp { margin-top: auto; font-size: 1.25rem; font-weight: 800; font-style: italic; }
    .brand-stamp strong { color: var(--fk-yellow); }
    .auth-form { padding: 2.25rem; display: flex; flex-direction: column; gap: 1rem; justify-content: center; }
    .auth-form h2 { margin: 0 0 0.25rem; font-size: 1.25rem; }
    .auth-form label { display: flex; flex-direction: column; gap: 0.3rem; font-size: 0.84rem; font-weight: 600; color: var(--muted); }
    input[type='email'], input[type='password'] { width: 100%; padding: 0.62rem 0.78rem; border: 1px solid #d0d5dd; border-radius: 4px; font-size: 0.94rem; }
    .error-box { background: var(--danger-bg); color: var(--danger); border: 1px solid #fecaca; border-radius: 4px; padding: 0.6rem 0.8rem; font-size: 0.86rem; }
    .submit-btn { width: 100%; padding: 0.76rem; font-size: 0.95rem; margin-top: 0.35rem; }
    .switch-link { text-align: center; font-size: 0.88rem; color: var(--muted); margin-top: 0.5rem; }
    .switch-link a { color: var(--fk-blue); font-weight: 700; text-decoration: none; }
    .switch-link a:hover { text-decoration: underline; }
    .back-home { text-align: center; font-size: 0.84rem; color: var(--subtle); text-decoration: none; }
    .back-home:hover { color: var(--fk-blue); }
    @media (max-width: 720px) { .auth-card { grid-template-columns: 1fr; } .auth-form { padding: 1.5rem; } }
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly error = signal('');
  readonly returnUrl = signal(this.route.snapshot.queryParamMap.get('returnUrl') || '');

  email = '';
  password = '';

  fill(email: string, password: string): void {
    this.email = email;
    this.password = password;
    this.error.set('');
  }

  submit(): void {
    this.error.set('');
    if (!this.email.trim() || !this.password) {
      this.error.set('Please enter both email and password.');
      return;
    }

    this.loading.set(true);
    this.auth.login({ email: this.email.trim(), password: this.password }).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.api.getCart().subscribe({ error: () => {} });
        this.api.showToast(`Welcome back, ${res.user.fullName} (${res.user.role})!`);

        const explicit = this.returnUrl();
        if (explicit) {
          this.router.navigateByUrl(explicit);
        } else if (res.user.role === 'Admin') {
          this.router.navigate(['/admin']);
        } else if (res.user.role === 'Seller') {
          this.router.navigate(['/seller']);
        } else {
          this.router.navigate(['/']);
        }
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(err?.error?.message || 'Invalid email or password.');
      },
    });
  }
}
