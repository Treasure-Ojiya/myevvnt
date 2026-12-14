import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, NgClass } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { OrganizerService } from '../../../../core/services/organizer-service/organizer-service';
import { UserService } from '../../../../core/services/user-service/user-service';
import { ToastService } from '../../../../core/services/toast-service/toast-service';
import {
  OrganizerDashboardSummary,
  PayoutResponse,
  UserModel,
} from '../../../../app-model/model';

const PAGE_SIZE = 8;

@Component({
  selector: 'app-finance',
  imports: [DatePipe, NgClass, ReactiveFormsModule, RouterLink],
  templateUrl: './finance.html',
  styleUrl: './finance.css',
})
export class Finance implements OnInit {
  private organizerService = inject(OrganizerService);
  private userService = inject(UserService);
  private toastService = inject(ToastService);

  readonly pageSize = PAGE_SIZE;

  // =========================
  // Balance (summary)
  // =========================
  summary = signal<OrganizerDashboardSummary | null>(null);
  summaryLoading = signal(true);
  summaryError = signal('');

  balance = computed(() => Number(this.summary()?.available_balance) || 0);

  // Where the money goes (the account saved on the profile).
  me = signal<UserModel | null>(null);
  hasBank = computed(() => !!this.me()?.bank_account_number);

  // =========================
  // Withdraw form
  // =========================
  amount = new FormControl('', { nonNullable: true });
  private amountText = toSignal(this.amount.valueChanges, { initialValue: '' });

  requested = computed(() => this.parseAmount(this.amountText()));

  amountError = computed(() => {
    if (!this.amountText().trim()) return '';
    const value = this.requested();
    if (value <= 0) return 'Enter an amount greater than zero.';
    if (value > this.balance()) {
      return `You can withdraw up to ${this.formatNaira(this.balance())}.`;
    }
    return '';
  });

  canSubmit = computed(
    () =>
      this.requested() > 0 &&
      this.requested() <= this.balance() &&
      !this.submitting(),
  );

  submitting = signal(false);
  formError = signal('');

  // =========================
  // Payouts list
  // =========================
  payouts = signal<PayoutResponse[]>([]);
  payoutsLoading = signal(true);
  payoutsError = signal('');
  page = signal(0);

  // Newest first.
  sortedPayouts = computed(() =>
    [...this.payouts()].sort(
      (a, b) =>
        (new Date(b.date).getTime() || 0) - (new Date(a.date).getTime() || 0),
    ),
  );

  totalPages = computed(() =>
    Math.max(1, Math.ceil(this.sortedPayouts().length / PAGE_SIZE)),
  );
  currentPage = computed(() => Math.min(this.page(), this.totalPages() - 1));

  pagedPayouts = computed(() => {
    const start = this.currentPage() * PAGE_SIZE;
    return this.sortedPayouts().slice(start, start + PAGE_SIZE);
  });

  rangeStart = computed(() =>
    this.sortedPayouts().length === 0 ? 0 : this.currentPage() * PAGE_SIZE + 1,
  );
  rangeEnd = computed(() =>
    Math.min((this.currentPage() + 1) * PAGE_SIZE, this.sortedPayouts().length),
  );

  // Page buttons: first, last and the ones around the current page. null is an ellipsis.
  pageItems = computed<(number | null)[]>(() => {
    const total = this.totalPages();
    const current = this.currentPage();

    if (total <= 7) {
      return Array.from({ length: total }, (_, i) => i);
    }

    let start = Math.max(1, current - 1);
    let end = Math.min(total - 2, current + 1);

    if (current < 3) {
      start = 1;
      end = 3;
    } else if (current > total - 4) {
      start = total - 4;
      end = total - 2;
    }

    const items: (number | null)[] = [0];
    if (start > 1) items.push(null);
    for (let i = start; i <= end; i++) items.push(i);
    if (end < total - 2) items.push(null);
    items.push(total - 1);

    return items;
  });

  // =========================
  // Lifecycle
  // =========================
  ngOnInit(): void {
    this.loadSummary();
    this.loadPayouts();
    this.loadMe();
  }

  loadSummary(silent = false): void {
    if (!silent) {
      this.summaryLoading.set(true);
      this.summaryError.set('');
    }

    this.organizerService.getDashboardSummary().subscribe({
      next: (summary) => {
        this.summary.set(summary);
        this.summaryLoading.set(false);
      },
      error: (error) => {
        console.error('Failed to load finance summary:', error);
        if (!silent) {
          this.summaryError.set('We could not load your figures.');
        }
        this.summaryLoading.set(false);
      },
    });
  }

  loadPayouts(): void {
    this.payoutsLoading.set(true);
    this.payoutsError.set('');

    this.organizerService.getPayouts().subscribe({
      next: (payouts) => {
        this.payouts.set(payouts ?? []);
        this.payoutsLoading.set(false);
      },
      error: (error) => {
        console.error('Failed to load payouts:', error);
        this.payoutsError.set('We could not load your payouts.');
        this.payoutsLoading.set(false);
      },
    });
  }

  // Only used to show the destination account; the page works without it.
  private loadMe(): void {
    this.userService.getUser().subscribe({
      next: (user) => this.me.set(user),
      error: () => {},
    });
  }

  // =========================
  // Withdraw
  // =========================
  withdrawAll(): void {
    if (this.balance() > 0) {
      this.amount.setValue(String(this.balance()));
    }
  }

  requestPayout(): void {
    if (!this.canSubmit()) {
      return;
    }

    this.submitting.set(true);
    this.formError.set('');

    const amount = this.requested();

    this.organizerService.requestPayout({ amount }).subscribe({
      next: (payout) => {
        const paid = Number(payout?.amount) || amount;

        // Update the figures straight away, then confirm with the server.
        this.summary.update((s) =>
          s
            ? {
                ...s,
                available_balance: Math.max(0, s.available_balance - paid),
                pending: (Number(s.pending) || 0) + paid,
              }
            : s,
        );
        if (payout) {
          this.payouts.update((list) => [payout, ...list]);
        }
        this.page.set(0);

        this.amount.reset('');
        this.submitting.set(false);
        this.toastService.show(
          `Payout of ${this.formatNaira(paid)} requested.`,
          'success',
        );
        this.loadSummary(true);
      },
      error: (error) => {
        this.submitting.set(false);
        this.formError.set(
          this.errorText(error, 'We could not request this payout. Try again.'),
        );
      },
    });
  }

  // =========================
  // Paging
  // =========================
  goToPage(index: number): void {
    this.page.set(Math.min(Math.max(0, index), this.totalPages() - 1));
    document
      .getElementById('payouts-top')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  prevPage(): void {
    this.goToPage(this.currentPage() - 1);
  }

  nextPage(): void {
    this.goToPage(this.currentPage() + 1);
  }

  // =========================
  // Display helpers
  // =========================
  // "1,500", "₦1500.50" and "1500" all work.
  private parseAmount(text: string): number {
    const n = Number(text.replace(/[₦,\s]/g, ''));
    return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
  }

  formatNaira(amount: number): string {
    return `₦${(Number(amount) || 0).toLocaleString('en-NG', { maximumFractionDigits: 2 })}`;
  }

  maskedAccount(): string {
    const number = this.me()?.bank_account_number ?? '';
    return number.length > 4 ? `•••• ${number.slice(-4)}` : number;
  }

  statusLabel(status: string): string {
    const s = (status ?? '').replace(/_/g, ' ').toLowerCase();
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : 'Unknown';
  }

  statusClasses(status: string): string {
    const s = (status ?? '').toLowerCase();

    if (['paid', 'completed', 'approved', 'success', 'successful'].includes(s))
      return 'bg-success/10 text-success-dark';
    if (['pending', 'processing', 'requested'].includes(s))
      return 'bg-accent/30 text-accent-dark';
    if (['rejected', 'failed', 'cancelled', 'canceled', 'declined'].includes(s))
      return 'bg-danger/10 text-danger-dark';

    return 'bg-gray-100 text-gray-600';
  }

  typeLabel(type: string): string {
    const s = (type ?? '').replace(/_/g, ' ').toLowerCase();
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : '—';
  }

  private errorText(error: any, fallback: string): string {
    const detail = error?.error?.detail;

    if (typeof detail === 'string') {
      return detail;
    }

    if (Array.isArray(detail) && detail.length > 0) {
      return detail.map((d) => d.msg).join(' | ');
    }

    return error?.error?.message ?? fallback;
  }
}