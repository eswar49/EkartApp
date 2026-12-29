import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { AuthResponse, LoginRequest, RegisterRequest, User, UserRole } from '../models';

const STORAGE_KEY = 'ekart_auth';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly baseUrl = 'http://localhost:5109/api/auth';

  readonly token = signal<string | null>(null);
  readonly currentUser = signal<User | null>(null);
  readonly isLoggedIn = computed(() => !!this.token() && !!this.currentUser());
  readonly role = computed<UserRole | null>(() => this.currentUser()?.role ?? null);
  readonly isAdmin = computed(() => this.role() === 'Admin');
  readonly isSeller = computed(() => this.role() === 'Seller');
  readonly isCustomer = computed(() => this.role() === 'Customer');
  readonly firstName = computed(() => {
    const name = this.currentUser()?.fullName?.trim();
    return name ? name.split(/\s+/)[0] : '';
  });

  // Global "Registration Required" modal state
  readonly authPrompt = signal<{ message: string; returnUrl: string } | null>(null);

  constructor() {
    this.restoreSession();
  }

  private restoreSession(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as AuthResponse;
      if (parsed?.token && parsed?.user) {
        this.token.set(parsed.token);
        this.currentUser.set(parsed.user);
      }
    } catch {
      this.clearSession();
    }
  }

  private persistSession(auth: AuthResponse): void {
    this.token.set(auth.token);
    this.currentUser.set(auth.user);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(auth));
    } catch {
      // Ignore storage quota errors
    }
  }

  clearSession(): void {
    this.token.set(null);
    this.currentUser.set(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }

  updateStoredUser(user: User): void {
    this.currentUser.set(user);
    const token = this.token();
    if (token) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ token, user }));
      } catch {
        // Ignore
      }
    }
  }

  register(payload: RegisterRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.baseUrl}/register`, payload)
      .pipe(tap((auth) => this.persistSession(auth)));
  }

  login(payload: LoginRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.baseUrl}/login`, payload)
      .pipe(tap((auth) => this.persistSession(auth)));
  }

  verifySession(): Observable<User> {
    return this.http.get<User>(`${this.baseUrl}/me`).pipe(
      tap({
        next: (user) => this.currentUser.set(user),
        error: () => this.clearSession(),
      })
    );
  }

  logout(): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/logout`, {}).pipe(
      tap({
        next: () => this.clearSession(),
        error: () => this.clearSession(),
      })
    );
  }

  requireMember(
    message = 'Only registered members can add products to the cart and buy them. Please register to continue.'
  ): boolean {
    if (this.isLoggedIn()) return true;
    this.authPrompt.set({ message, returnUrl: this.router.url || '/' });
    return false;
  }

  closePrompt(): void {
    this.authPrompt.set(null);
  }

  goToRegister(): void {
    const returnUrl = this.authPrompt()?.returnUrl ?? '/';
    this.closePrompt();
    this.router.navigate(['/register'], { queryParams: { returnUrl } });
  }

  goToLogin(): void {
    const returnUrl = this.authPrompt()?.returnUrl ?? '/';
    this.closePrompt();
    this.router.navigate(['/login'], { queryParams: { returnUrl } });
  }
}
