import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, NgClass, NgTemplateOutlet } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { filter, forkJoin, map, of, switchMap } from 'rxjs';

import { EventListItem } from '../../../../app-model/model';
import { OrganizerService } from '../../../../core/services/organizer-service/organizer-service';
import { ToastService } from '../../../../core/services/toast-service/toast-service';

import {
  ConfirmModal,
  ConfirmModalData,
} from '../../../../shared/modals/confirm-modal/confirm-modal';

type StatusFilter = '' | 'published' | 'completed';

const PAGE_SIZE = 10;

// One ticket type inside the edit panel, with its own small form.

@Component({
  selector: 'app-manage-events',
  imports: [RouterLink, DatePipe, NgClass, NgTemplateOutlet],
  templateUrl: './manage-events.html',
  styleUrl: './manage-events.css',
})
export class ManageEvents {
  private organizerService = inject(OrganizerService);
  private dialog = inject(MatDialog); // still used for the confirm dialogs
  private router = inject(Router);
  private toastService = inject(ToastService);

  // =========================
  // List state
  // =========================

  events = signal<EventListItem[]>([]);
  isLoading = signal(true);
  loadError = signal('');
  // GET /events/me returns every event the user owns and takes no
  // parameters, so search and the status chips filter the list here.
  query = signal('');
  statusFilter = signal<StatusFilter>('');

  // Pagination (the list is filtered and sorted in the browser, so it pages here too).
  readonly pageSize = PAGE_SIZE;
  page = signal(0);

  publishingId = signal<string | null>(null);
  featuringId = signal<string | null>(null);
  deletingId = signal<string | null>(null);

  readonly statusOptions: { id: StatusFilter; label: string }[] = [
    { id: '', label: 'All' },
    // { id: 'draft', label: 'Draft' },
    { id: 'published', label: 'Published' },
    { id: 'completed', label: 'Completed' },
    // { id: 'cancelled', label: 'Cancelled' },
  ];

  hasFilters = computed(() => !!this.query().trim() || !!this.statusFilter());

  // Search and status chip applied here, newest event first.
  visibleEvents = computed(() => {
    const status = this.statusFilter();
    const term = this.query().trim().toLowerCase();

    return this.events()
      .filter((e) => !status || e.status.toLowerCase() === status)
      .filter(
        (e) =>
          !term ||
          e.title.toLowerCase().includes(term) ||
          e.location.toLowerCase().includes(term),
      )
      .sort((a, b) => b.event_date.localeCompare(a.event_date));
  });

  totalPages = computed(() =>
    Math.max(1, Math.ceil(this.visibleEvents().length / PAGE_SIZE)),
  );

  // Clamped, so deleting the last event on the last page lands on the page before it.
  currentPage = computed(() => Math.min(this.page(), this.totalPages() - 1));

  pagedEvents = computed(() => {
    const start = this.currentPage() * PAGE_SIZE;
    return this.visibleEvents().slice(start, start + PAGE_SIZE);
  });

  rangeStart = computed(() =>
    this.visibleEvents().length === 0 ? 0 : this.currentPage() * PAGE_SIZE + 1,
  );

  rangeEnd = computed(() =>
    Math.min((this.currentPage() + 1) * PAGE_SIZE, this.visibleEvents().length),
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
  // feature
  // =========================
  askFeature(event: EventListItem): void {
    if (event.featured || this.featuringId()) {
      return;
    }

    this.confirm({
      title: 'Feature this event?',
      message: `"${event.title}" will receive additional visibility. You'll be redirected to Paystack to complete payment.`,
      confirmLabel: 'Continue to payment',
    }).subscribe(() => this.startFeaturePayment(event));
  }

  private startFeaturePayment(event: EventListItem): void {
    this.featuringId.set(event.uuid);

    this.organizerService.payForEvent(event.uuid).subscribe({
      next: (response) => {
        if (!response.authorization_url) {
          this.featuringId.set(null);
          this.toastService.show(
            'Payment could not be started. Please try again.',
            'error',
            5000,
          );
          return;
        }

        window.location.assign(response.authorization_url);
      },
      error: (error) => {
        console.error('Feature payment failed:', error);
        this.toastService.show(
          this.errorText(error, 'Could not initiate feature payment.'),
          'error',
          5000,
        );
        this.featuringId.set(null);
      },
    });
  }

  // =========================
  // Lifecycle
  // =========================

  constructor() {
    this.load();
  }

  load(): void {
    this.isLoading.set(true);
    this.loadError.set('');

    // The API pages the list: get page 1, then the remaining pages, so the
    // search, status chips and paging below keep working on the full list.
    this.organizerService
      .getMyEvents({ page: 1 })
      .pipe(
        switchMap((first) => {
          const rest = Array.from(
            { length: Math.max(0, first.total_pages - 1) },
            (_, i) => this.organizerService.getMyEvents({ page: i + 2 }),
          );

          return rest.length
            ? forkJoin(rest).pipe(map((pages) => [first, ...pages]))
            : of([first]);
        }),
        map((pages) => pages.flatMap((p) => p.items)),
      )
      .subscribe({
        next: (events) => {
          this.events.set(events);
          this.isLoading.set(false);
        },
        error: (error) => {
          console.error('Failed to load events:', error);
          this.loadError.set(
            'We could not load your events. Please try again.',
          );
          this.isLoading.set(false);
        },
      });
  }

  retry(): void {
    this.load();
  }

  onQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
    this.page.set(0);
  }

  setStatus(id: StatusFilter): void {
    this.statusFilter.set(id);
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

  // Bring the top of the list back into view after changing page.
  private scrollToTop(): void {
    document
      .getElementById('events-top')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // View and Edit open the event's own page (the page reads ?tab= to pick a tab).
  openView(event: EventListItem): void {
    this.router.navigate(['/events/organizer/manage-events', event.uuid]);
  }

  openEdit(event: EventListItem): void {
    this.router.navigate(['/events/organizer/manage-events', event.uuid], {
      queryParams: { tab: 'edit' },
    });
  }

  askPublish(event: EventListItem): void {
    this.confirm({
      title: 'Publish this event?',
      message: `"${event.title}" will become visible to everyone and open for booking.`,
      confirmLabel: 'Yes, publish',
    }).subscribe(() => this.publish(event));
  }

  private publish(event: EventListItem): void {
    this.publishingId.set(event.uuid);

    this.organizerService.publishEvent(event.uuid).subscribe({
      next: (updated) => {
        this.events.update((list) =>
          list.map((e) =>
            e.uuid === updated.uuid ? { ...e, status: updated.status } : e,
          ),
        );
        this.toastService.show(`"${updated.title}" is now live.`, 'success');
        this.publishingId.set(null);
      },
      error: (error) => {
        console.error('Publish failed:', error);
        this.toastService.show(
          this.errorText(error, 'Could not publish this event.'),
          'error',
          5000,
        );
        this.publishingId.set(null);
      },
    });
  }

  askDelete(event: EventListItem): void {
    const sold =
      event.tickets_sold > 0
        ? ` ${event.tickets_sold} ${event.tickets_sold === 1 ? 'ticket has' : 'tickets have'} already been sold.`
        : '';

    this.confirm({
      title: 'Delete this event?',
      message: `"${event.title}" will be removed permanently.${sold} This cannot be undone.`,
      confirmLabel: 'Yes, delete',
      tone: 'danger',
    }).subscribe(() => this.delete(event));
  }

  private delete(event: EventListItem): void {
    this.deletingId.set(event.uuid);

    this.organizerService.deleteEvent(event.uuid).subscribe({
      next: () => {
        this.events.update((list) => list.filter((e) => e.uuid !== event.uuid));
        this.toastService.show(`"${event.title}" was deleted.`, 'success');
        this.deletingId.set(null);
      },
      error: (error) => {
        console.error('Delete failed:', error);
        this.toastService.show(
          this.errorText(error, 'Could not delete this event.'),
          'error',
          5000,
        );
        this.deletingId.set(null);
      },
    });
  }

  statusLabel(status: string): string {
    return status.charAt(0).toUpperCase() + status.slice(1).toLowerCase();
  }

  statusClasses(status: string): string {
    switch (status.toLowerCase()) {
      case 'published':
        return 'bg-success/10 text-success-dark';
      case 'completed':
        return 'bg-brand-soft text-brand-dark';
      case 'cancelled':
        return 'bg-danger/10 text-danger-dark';
      default:
        return 'bg-gray-100 text-gray-600';
    }
  }

  private confirm(data: ConfirmModalData) {
    return this.dialog
      .open<ConfirmModal, ConfirmModalData, boolean>(ConfirmModal, {
        data,
        width: '420px',
        maxWidth: '92vw',
        autoFocus: 'dialog',
      })
      .afterClosed()
      .pipe(filter((confirmed) => confirmed === true));
  }

  private errorText(error: unknown, fallback: string): string {
    const e = error as { error?: { detail?: unknown; message?: string } };

    if (typeof e?.error?.detail === 'string') {
      return e.error.detail;
    }

    return e?.error?.message ?? fallback;
  }
}
