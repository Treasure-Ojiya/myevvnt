import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, NgClass } from '@angular/common';
import { RouterLink } from '@angular/router';

import { OrganizerService } from '../../../../core/services/organizer-service/organizer-service';
import {
  OrganizerDashboardSummary,
  OrganizerOrderDetails,
} from '../../../../app-model/model';

const PAGE_SIZE = 10;

interface StatusOption {
  id: string; // 'all' or a lowercase status
  label: string;
  count: number;
}

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, DatePipe, NgClass],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard implements OnInit {
  private organizerService = inject(OrganizerService);

  readonly pageSize = PAGE_SIZE;

  // =========================
  // Summary (stat cards)
  // =========================
  summary = signal<OrganizerDashboardSummary | null>(null);
  summaryLoading = signal(true);
  summaryError = signal('');

  // =========================
  // Orders
  // =========================
  orders = signal<OrganizerOrderDetails[]>([]);
  ordersLoading = signal(true);
  ordersError = signal('');

  query = signal('');
  statusFilter = signal('all');
  page = signal(0);

  // Drawer
  selected = signal<OrganizerOrderDetails | null>(null);
  copied = signal(false);

  // One option per status found in the orders, each with a count.
  statusOptions = computed<StatusOption[]>(() => {
    const list = this.orders();
    const counts = new Map<string, number>();

    for (const order of list) {
      const key = (order.status ?? '').toLowerCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }

    return [
      { id: 'all', label: 'All', count: list.length },
      ...[...counts.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([id, count]) => ({ id, label: this.statusLabel(id), count })),
    ];
  });

  // Search and status applied here, newest order first.
  filteredOrders = computed(() => {
    const term = this.query().trim().toLowerCase();
    const status = this.statusFilter();

    return this.orders()
      .filter((o) => status === 'all' || (o.status ?? '').toLowerCase() === status)
      .filter(
        (o) =>
          !term ||
          o.order_id.toLowerCase().includes(term) ||
          o.buyer.toLowerCase().includes(term) ||
          o.event.toLowerCase().includes(term),
      )
      .sort((a, b) => (new Date(b.date).getTime() || 0) - (new Date(a.date).getTime() || 0));
  });

  hasFilters = computed(() => !!this.query().trim() || this.statusFilter() !== 'all');

  // ─── Pagination ───
  totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredOrders().length / PAGE_SIZE)),
  );

  // Clamped, so removing the last row of the last page can't leave an empty page.
  currentPage = computed(() => Math.min(this.page(), this.totalPages() - 1));

  pagedOrders = computed(() => {
    const start = this.currentPage() * PAGE_SIZE;
    return this.filteredOrders().slice(start, start + PAGE_SIZE);
  });

  rangeStart = computed(() =>
    this.filteredOrders().length === 0 ? 0 : this.currentPage() * PAGE_SIZE + 1,
  );

  rangeEnd = computed(() =>
    Math.min((this.currentPage() + 1) * PAGE_SIZE, this.filteredOrders().length),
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
    this.loadOrders();
  }

  loadSummary(): void {
    this.summaryLoading.set(true);
    this.summaryError.set('');

    this.organizerService.getDashboardSummary().subscribe({
      next: (summary) => {
        this.summary.set(summary);
        this.summaryLoading.set(false);
      },
      error: (error) => {
        console.error('Failed to load dashboard summary:', error);
        this.summaryError.set('We could not load your figures.');
        this.summaryLoading.set(false);
      },
    });
  }

  loadOrders(): void {
    this.ordersLoading.set(true);
    this.ordersError.set('');

    this.organizerService.getOrganizerOrder().subscribe({
      next: (orders) => {
        this.orders.set(orders ?? []);
        this.ordersLoading.set(false);
      },
      error: (error) => {
        console.error('Failed to load orders:', error);
        this.ordersError.set('We could not load your orders.');
        this.ordersLoading.set(false);
      },
    });
  }

  // =========================
  // Filters and paging
  // =========================
  onQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
    this.page.set(0);
  }

  setStatus(id: string): void {
    this.statusFilter.set(id);
    this.page.set(0);
  }

  clearFilters(): void {
    this.query.set('');
    this.statusFilter.set('all');
    this.page.set(0);
  }

  goToPage(index: number): void {
    this.page.set(Math.min(Math.max(0, index), this.totalPages() - 1));
    this.scrollToTop();
  }

  prevPage(): void {
    this.goToPage(this.currentPage() - 1);
  }

  nextPage(): void {
    this.goToPage(this.currentPage() + 1);
  }

  // Bring the top of the orders list back into view after changing page.
  private scrollToTop(): void {
    document
      .getElementById('orders-top')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // =========================
  // Drawer
  // =========================
  openOrder(order: OrganizerOrderDetails): void {
    this.copied.set(false);
    this.selected.set(order);
  }

  @HostListener('document:keydown.escape')
  closeOrder(): void {
    this.selected.set(null);
  }

  copyOrderId(order: OrganizerOrderDetails): void {
    navigator.clipboard
      ?.writeText(order.order_id)
      .then(() => {
        this.copied.set(true);
        setTimeout(() => this.copied.set(false), 2000);
      })
      .catch(() => {
        /* clipboard unavailable: the ID is still visible */
      });
  }

  // =========================
  // Display helpers
  // =========================
  formatNaira(amount: number): string {
    return `₦${(Number(amount) || 0).toLocaleString('en-NG', { maximumFractionDigits: 2 })}`;
  }

  shortId(id: string): string {
    return id.length > 8 ? `${id.slice(0, 8)}…` : id;
  }

  statusLabel(status: string): string {
    const s = (status ?? '').replace(/_/g, ' ').toLowerCase();
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : 'Unknown';
  }

  statusClasses(status: string): string {
    const s = (status ?? '').toLowerCase();

    if (['paid', 'completed', 'confirmed', 'success'].includes(s))
      return 'bg-success/10 text-success-dark';
    if (['pending', 'processing', 'reserved'].includes(s))
      return 'bg-accent/30 text-accent-dark';
    if (['cancelled', 'canceled', 'expired', 'failed', 'refunded'].includes(s))
      return 'bg-danger/10 text-danger-dark';

    return 'bg-gray-100 text-gray-600';
  }

  typeLabel(type: string): string {
    const s = (type ?? '').replace(/_/g, ' ').toLowerCase();
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : '—';
  }
}