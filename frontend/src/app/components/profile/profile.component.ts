import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { UserAddress } from '../../models';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-profile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  template: `
    <div class="profile-grid">
      <!-- Account Details -->
      <section class="card profile-card">
        <div class="profile-head">
          <div class="avatar">{{ (auth.firstName() || 'U').charAt(0).toUpperCase() }}</div>
          <div>
            <h1>{{ auth.currentUser()?.fullName }}</h1>
            <div class="meta-line">
              <span>{{ auth.currentUser()?.email }}</span>
              <span class="role-badge">{{ auth.role() }}</span>
            </div>
          </div>
        </div>

        <form class="profile-form" (ngSubmit)="saveProfile()">
          <h2>Edit Profile</h2>
          <label>
            <span>Full Name *</span>
            <input type="text" [(ngModel)]="profileForm.fullName" name="fullName" required minlength="2" maxlength="100" />
          </label>
          <label>
            <span>Phone Number</span>
            <input type="text" [(ngModel)]="profileForm.phone" name="phone" placeholder="e.g. 9876543210" maxlength="20" />
          </label>
          <label>
            <span>Email (read-only)</span>
            <input type="text" [value]="auth.currentUser()?.email || ''" disabled class="readonly" />
          </label>
          <button type="submit" class="btn btn-primary" [disabled]="savingProfile()">
            {{ savingProfile() ? 'Saving...' : 'Save Profile' }}
          </button>
        </form>
      </section>

      <!-- Saved Addresses -->
      <section class="card addr-section">
        <div class="addr-head">
          <div>
            <h2>Saved Delivery Addresses ({{ addresses().length }})</h2>
            <p class="subtitle">Pick any saved address during checkout.</p>
          </div>
          <button class="btn btn-orange btn-sm" (click)="toggleAddrForm()">
            {{ showAddrForm() ? 'Close' : '+ Add New Address' }}
          </button>
        </div>

        @if (showAddrForm()) {
          <form class="addr-form" (ngSubmit)="saveAddress()">
            <h3>{{ editingAddrId() ? 'Edit Address' : 'New Address' }}</h3>
            <div class="form-grid">
              <label>
                <span>Label</span>
                <select [(ngModel)]="addrForm.label" name="label">
                  <option value="Home">Home</option>
                  <option value="Work">Work</option>
                  <option value="Other">Other</option>
                </select>
              </label>
              <label>
                <span>Recipient Name *</span>
                <input type="text" [(ngModel)]="addrForm.recipientName" name="recipientName" required maxlength="100" />
              </label>
              <label>
                <span>Phone</span>
                <input type="text" [(ngModel)]="addrForm.phone" name="addrPhone" maxlength="20" />
              </label>
              <label class="full-span">
                <span>Street Address / Flat / Landmark *</span>
                <textarea [(ngModel)]="addrForm.addressLine" name="addressLine" rows="2" required maxlength="250"></textarea>
              </label>
              <label>
                <span>City *</span>
                <input type="text" [(ngModel)]="addrForm.city" name="city" required maxlength="80" />
              </label>
              <label>
                <span>Pincode *</span>
                <input type="text" [(ngModel)]="addrForm.pincode" name="pincode" required maxlength="15" />
              </label>
            </div>
            <label class="default-check">
              <input type="checkbox" [(ngModel)]="addrForm.isDefault" name="isDefault" />
              <span>Set as default delivery address</span>
            </label>
            <div class="form-actions">
              <button type="submit" class="btn btn-orange btn-sm">{{ editingAddrId() ? 'Update Address' : 'Save Address' }}</button>
              <button type="button" class="btn btn-secondary btn-sm" (click)="resetAddrForm()">Cancel</button>
            </div>
          </form>
        }

        @if (loading()) {
          <p class="empty">Loading saved addresses...</p>
        } @else if (addresses().length === 0) {
          <div class="empty">
            No saved addresses yet. Add your Home or Work address for faster checkout!
          </div>
        } @else {
          <div class="addr-list">
            @for (a of addresses(); track a.id) {
              <div class="addr-card" [class.default]="a.isDefault">
                <div class="addr-top">
                  <span class="label-chip">{{ a.label }}</span>
                  @if (a.isDefault) {
                    <span class="default-badge">Default</span>
                  }
                  <div class="addr-actions">
                    @if (!a.isDefault) {
                      <button class="text-btn" (click)="setDefault(a)">Set Default</button>
                    }
                    <button class="text-btn" (click)="editAddress(a)">Edit</button>
                    <button class="text-btn danger" (click)="deleteAddress(a)">Delete</button>
                  </div>
                </div>
                <strong>{{ a.recipientName }}</strong>
                <div class="addr-text">{{ a.addressLine }}</div>
                <div class="addr-text">{{ a.city }} &ndash; <strong>{{ a.pincode }}</strong></div>
                @if (a.phone) {
                  <div class="addr-text muted">Phone: {{ a.phone }}</div>
                }
              </div>
            }
          </div>
        }
      </section>
    </div>
  `,
  styles: `
    .profile-grid { display: grid; grid-template-columns: 360px 1fr; gap: 1.15rem; align-items: start; }
    .profile-card { padding: 1.35rem; }
    .profile-head { display: flex; align-items: center; gap: 0.9rem; padding-bottom: 1rem; border-bottom: 1px solid var(--border); margin-bottom: 1rem; }
    .avatar { width: 54px; height: 54px; border-radius: 50%; background: var(--fk-blue); color: #fff; font-size: 1.5rem; font-weight: 800; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    h1 { margin: 0; font-size: 1.25rem; }
    .meta-line { display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap; font-size: 0.82rem; color: var(--subtle); margin-top: 0.15rem; }
    .role-badge { background: #ccfbf1; color: var(--fk-blue); font-size: 0.7rem; font-weight: 800; padding: 0.1rem 0.45rem; border-radius: 999px; text-transform: uppercase; }
    .profile-form { display: flex; flex-direction: column; gap: 0.8rem; }
    .profile-form h2 { margin: 0; font-size: 1.02rem; }
    .profile-form label, .addr-form label { display: flex; flex-direction: column; gap: 0.25rem; font-size: 0.82rem; font-weight: 600; color: var(--muted); }
    .readonly { background: #f1f5f9 !important; color: var(--subtle) !important; }
    .addr-section { padding: 1.35rem; }
    .addr-head { display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; margin-bottom: 1rem; }
    .addr-head h2 { margin: 0; font-size: 1.15rem; }
    .subtitle { margin: 0.15rem 0 0; font-size: 0.84rem; color: var(--subtle); }
    .addr-form { background: #f8fafc; border: 1px solid var(--border); border-radius: 8px; padding: 1rem; margin-bottom: 1rem; }
    .addr-form h3 { margin: 0 0 0.75rem; font-size: 0.98rem; }
    .form-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.75rem; }
    .full-span { grid-column: 1 / -1; }
    .default-check { flex-direction: row !important; align-items: center; gap: 0.5rem; margin-top: 0.75rem; cursor: pointer; }
    .form-actions { display: flex; gap: 0.5rem; margin-top: 0.85rem; }
    .addr-list { display: flex; flex-direction: column; gap: 0.75rem; }
    .addr-card { border: 1px solid var(--border); border-radius: 8px; padding: 0.95rem 1.1rem; background: #fff; }
    .addr-card.default { border-color: var(--fk-blue); background: #f0fdfa; }
    .addr-top { display: flex; align-items: center; gap: 0.45rem; margin-bottom: 0.4rem; }
    .label-chip { background: #e2e8f0; color: #334155; font-size: 0.7rem; font-weight: 800; text-transform: uppercase; padding: 0.12rem 0.45rem; border-radius: 3px; }
    .default-badge { background: var(--fk-blue); color: #fff; font-size: 0.68rem; font-weight: 800; padding: 0.12rem 0.45rem; border-radius: 999px; }
    .addr-actions { margin-left: auto; display: flex; gap: 0.7rem; }
    .text-btn { background: none; border: none; color: var(--fk-blue); font-size: 0.8rem; font-weight: 700; cursor: pointer; }
    .text-btn.danger { color: var(--danger); }
    .addr-text { font-size: 0.88rem; color: var(--text); }
    .muted { color: var(--subtle); margin-top: 0.15rem; }
    .empty { padding: 1.75rem; text-align: center; color: var(--muted); }
    @media (max-width: 900px) { .profile-grid { grid-template-columns: 1fr; } .form-grid { grid-template-columns: 1fr; } }
  `,
})
export class ProfileComponent implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  readonly addresses = signal<UserAddress[]>([]);
  readonly loading = signal(true);
  readonly savingProfile = signal(false);
  readonly showAddrForm = signal(false);
  readonly editingAddrId = signal<number | null>(null);

  profileForm = { fullName: '', phone: '' };
  addrForm = this.defaultAddrForm();

  private defaultAddrForm() {
    return {
      label: 'Home',
      recipientName: this.auth.currentUser()?.fullName ?? '',
      phone: this.auth.currentUser()?.phone ?? '',
      addressLine: '',
      city: '',
      pincode: '',
      isDefault: false,
    };
  }

  ngOnInit(): void {
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login'], { queryParams: { returnUrl: '/profile' } });
      return;
    }
    this.profileForm = {
      fullName: this.auth.currentUser()?.fullName ?? '',
      phone: this.auth.currentUser()?.phone ?? '',
    };
    this.loadAddresses();
  }

  saveProfile(): void {
    if (!this.profileForm.fullName.trim()) {
      this.api.showToast('Full name is required.', 'error');
      return;
    }
    this.savingProfile.set(true);
    this.api
      .updateProfile({
        fullName: this.profileForm.fullName.trim(),
        phone: this.profileForm.phone.trim() || undefined,
      })
      .subscribe({
        next: (user) => {
          this.savingProfile.set(false);
          this.auth.updateStoredUser(user);
          this.api.showToast('Profile updated!');
        },
        error: (err) => {
          this.savingProfile.set(false);
          this.api.showToast(err?.error?.message || 'Failed to update profile.', 'error');
        },
      });
  }

  loadAddresses(): void {
    this.loading.set(true);
    this.api.getAddresses().subscribe({
      next: (list) => {
        this.addresses.set(list);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.api.showToast('Failed to load addresses.', 'error');
      },
    });
  }

  toggleAddrForm(): void {
    if (this.showAddrForm()) {
      this.resetAddrForm();
    } else {
      this.addrForm = this.defaultAddrForm();
      this.showAddrForm.set(true);
    }
  }

  editAddress(a: UserAddress): void {
    this.editingAddrId.set(a.id);
    this.addrForm = {
      label: a.label,
      recipientName: a.recipientName,
      phone: a.phone ?? '',
      addressLine: a.addressLine,
      city: a.city,
      pincode: a.pincode,
      isDefault: a.isDefault,
    };
    this.showAddrForm.set(true);
  }

  resetAddrForm(): void {
    this.editingAddrId.set(null);
    this.addrForm = this.defaultAddrForm();
    this.showAddrForm.set(false);
  }

  saveAddress(): void {
    const payload = {
      label: this.addrForm.label,
      recipientName: this.addrForm.recipientName.trim(),
      phone: this.addrForm.phone.trim() || undefined,
      addressLine: this.addrForm.addressLine.trim(),
      city: this.addrForm.city.trim(),
      pincode: this.addrForm.pincode.trim(),
      isDefault: this.addrForm.isDefault,
    };

    const id = this.editingAddrId();
    const onDone = () => {
      this.api.showToast(id ? 'Address updated.' : 'Address saved!');
      this.resetAddrForm();
      this.loadAddresses();
    };
    const onErr = (err: { error?: { message?: string } }) =>
      this.api.showToast(err?.error?.message || 'Could not save address.', 'error');

    if (id) {
      this.api.updateAddress(id, payload).subscribe({ next: onDone, error: onErr });
    } else {
      this.api.addAddress(payload).subscribe({ next: onDone, error: onErr });
    }
  }

  setDefault(a: UserAddress): void {
    this.api.setDefaultAddress(a.id).subscribe({
      next: () => {
        this.api.showToast(`${a.label} address set as default.`);
        this.loadAddresses();
      },
    });
  }

  deleteAddress(a: UserAddress): void {
    if (!confirm(`Delete "${a.label}" address?`)) return;
    this.api.deleteAddress(a.id).subscribe({
      next: () => {
        this.api.showToast('Address deleted.');
        this.loadAddresses();
      },
    });
  }
}
