import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { CATEGORY_IMAGES, PRODUCT_CATEGORIES } from './models';
import { ApiService } from './services/api.service';
import { AuthService } from './services/auth.service';

@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive, FormsModule],
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App implements OnInit {
  protected readonly api = inject(ApiService);
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly categories = PRODUCT_CATEGORIES;
  protected readonly categoryImages = CATEGORY_IMAGES;
  protected readonly drawerOpen = signal(false);
  protected readonly isAuthPage = signal(false);
  protected searchQuery = '';

  protected readonly categoryCounts = computed(() => {
    const counts = new Map<string, number>();
    for (const p of this.api.products() ?? []) {
      counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
    }
    return counts;
  });

  protected readonly totalProductsCount = computed(() => this.api.products()?.length ?? 0);

  ngOnInit(): void {
    this.updateAuthRouteState(this.router.url);
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => this.updateAuthRouteState(e.urlAfterRedirects || e.url));

    if (this.auth.token()) {
      this.auth.verifySession().subscribe({
        next: () => this.api.getCart().subscribe({ error: () => {} }),
        error: () => this.api.cartCount.set(0),
      });
    }
    this.api.getWishlist().subscribe({ error: () => {} });
    this.api.getProducts().subscribe({ error: () => {} });
  }

  private updateAuthRouteState(url: string): void {
    const path = url.split('?')[0].split('#')[0];
    this.isAuthPage.set(path === '/login' || path === '/register');
    if (this.isAuthPage()) {
      this.drawerOpen.set(false);
    }
  }

  submitSearch(): void {
    const q = this.searchQuery.trim();
    this.router.navigate(['/products'], {
      queryParams: q ? { q } : {},
    });
  }

  logout(): void {
    this.auth.logout().subscribe({
      next: () => {
        this.api.cartCount.set(0);
        this.api.showToast('Signed out successfully.');
        this.closeDrawer();
        this.router.navigate(['/']);
      },
    });
  }

  toggleDrawer(): void {
    this.drawerOpen.update((v) => !v);
  }

  closeDrawer(): void {
    this.drawerOpen.set(false);
  }

  onFooterClick(event: Event): void {
    const target = event.target as HTMLElement | null;
    if (target?.closest('a')) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }
}
