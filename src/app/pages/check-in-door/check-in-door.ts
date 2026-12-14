import {
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  catchError,
  debounceTime,
  distinctUntilChanged,
  EMPTY,
  switchMap,
  timer,
} from 'rxjs';
import {
  EventCheckInResponse,
  EventGuestCheckIn,
  EventIdCheckInStats,
} from '../../app-model/model'; // adjust path
import { OrganizerService } from '../../core/services/organizer-service/organizer-service'; // adjust path
import { ToastService } from '../../core/services/toast-service/toast-service'; // adjust path

type GuestFilter = 'all' | 'checked_in' | 'not_checked_in';
type DoorTab = 'scan' | 'checked_in' | 'guests';

// The door screen: type or scan a code, see the result, search the guest list.
@Component({
  selector: 'app-check-in-door',
  imports: [DatePipe, ReactiveFormsModule, RouterLink],
  templateUrl: './check-in-door.html',
})
export class CheckInDoor implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private organizerService = inject(OrganizerService);
  private toastService = inject(ToastService);
  private destroyRef = inject(DestroyRef);

  readonly eventId = this.route.snapshot.paramMap.get('id') ?? '';
  readonly pageSize = 20;
  readonly pollMs = 5000;

  readonly tabs: { id: DoorTab; label: string }[] = [
    { id: 'scan', label: 'Scan' },
    { id: 'checked_in', label: 'Checked in' },
    { id: 'guests', label: 'Guests' },
  ];

  // Filter pills on the Guests tab (the Checked in tab has its own list).
  readonly filters: { id: GuestFilter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'not_checked_in', label: 'Not checked in' },
  ];

  tab = signal<DoorTab>('scan');

  codeInput = viewChild<ElementRef<HTMLInputElement>>('codeInput');

  eventTitle = signal('');

  // Only people added as staff can leave (hosts and admins just view).
  isStaff = signal(false);
  confirmingLeave = signal(false);
  leaving = signal(false);
  stats = signal<EventIdCheckInStats | null>(null);

  code = new FormControl('', { nonNullable: true });
  search = new FormControl('', { nonNullable: true });
  statusFilter = signal<GuestFilter>('all');

  result = signal<EventCheckInResponse | null>(null);
  scanning = signal(false);

  guests = signal<EventGuestCheckIn[]>([]);
  total = signal(0);
  guestsLoading = signal(true);
  loadingMore = signal(false);
  guestsError = signal('');
  busyOrderId = signal<string | null>(null);

  hasMore = computed(() => this.guests().length < this.total());

  ngOnInit(): void {
    this.loadTitle();
    this.startStatsPolling();

    this.search.valueChanges
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.loadGuests());
  }

  // =========================
  // Header + stats
  // =========================
  private loadTitle(): void {
    this.organizerService.getMyStaffEvents().subscribe({
      next: (events) => {
        const match = events.find((e) => e.event_id === this.eventId);
        if (match) {
          this.eventTitle.set(match.title);
          this.isStaff.set(true);
        }
      },
      error: () => {}, // title is cosmetic (hosts/admins may not be staff)
    });
  }

  // Live count, refreshed every few seconds while the page is open.
  private startStatsPolling(): void {
    timer(0, this.pollMs)
      .pipe(
        switchMap(() =>
          document.hidden
            ? EMPTY
            : this.organizerService
                .getEventCheckInStats(this.eventId)
                .pipe(catchError(() => EMPTY)),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((stats) => this.stats.set(stats));
  }

  private refreshStats(): void {
    this.organizerService.getEventCheckInStats(this.eventId).subscribe({
      next: (stats) => this.stats.set(stats),
      error: () => {},
    });
  }

  // =========================
  // Code entry (scan or typed ref)
  // =========================
  submitCode(): void {
    const code = this.code.value.trim();

    if (!code || this.scanning()) {
      return;
    }

    this.scanning.set(true);

    this.organizerService.scanCheckIn(this.eventId, { code }).subscribe({
      next: (res) => {
        this.scanning.set(false);
        this.code.reset('');
        this.showResult(res);
        this.focusCode();
      },
      error: (error) => {
        this.scanning.set(false);
        this.toastService.show(
          this.errorText(error, 'Could not check this code. Try again.'),
          'error',
          5000,
        );
      },
    });
  }

  dismissResult(): void {
    this.result.set(null);
    this.focusCode();
  }

  private showResult(res: EventCheckInResponse): void {
    this.result.set(res);
    this.applyGuest(res.guest);
    this.refreshStats();
  }

  private focusCode(): void {
    setTimeout(() => this.codeInput()?.nativeElement.focus());
  }

  // =========================
  // Leave this event (staff only)
  // =========================
  leaveEvent(): void {
    if (this.leaving()) {
      return;
    }

    this.leaving.set(true);

    this.organizerService.leaveEvent(this.eventId).subscribe({
      next: () => {
        this.toastService.show('You left this event.', 'success');
        this.router.navigate(['/profile'], {
          queryParams: { tab: 'check-in' },
        });
      },
      error: (error) => {
        this.leaving.set(false);
        this.confirmingLeave.set(false);
        this.toastService.show(
          this.errorText(error, 'Could not leave this event. Try again.'),
          'error',
          5000,
        );
      },
    });
  }

  // =========================
  // Tabs
  // =========================
  setTab(tab: DoorTab): void {
    if (this.tab() === tab) return;

    this.tab.set(tab);

    if (tab === 'scan') {
      this.focusCode();
      return;
    }

    // The two list tabs share one list; the tab decides the status filter.
    this.statusFilter.set(tab === 'checked_in' ? 'checked_in' : 'all');
    this.loadGuests();
  }

  // Counts shown on the tabs (bookings, from the live stats).
  tabCount(tab: DoorTab): number | null {
    const stats = this.stats();
    if (!stats) return null;
    if (tab === 'checked_in') return stats.orders_checked_in;
    if (tab === 'guests') return stats.orders_total;
    return null;
  }

  // =========================
  // Guest list
  // =========================
  setFilter(filter: GuestFilter): void {
    this.statusFilter.set(filter);
    this.loadGuests();
  }

  loadGuests(): void {
    this.guestsLoading.set(true);
    this.guestsError.set('');

    this.organizerService
      .getEventCheckInGuests(this.eventId, this.listParams(0))
      .subscribe({
        next: (res) => {
          this.guests.set(res.items);
          this.total.set(res.total);
          this.guestsLoading.set(false);
        },
        error: (error) => {
          console.error('Failed to load guests:', error);
          this.guestsError.set(
            this.errorText(error, 'We could not load the guest list.'),
          );
          this.guestsLoading.set(false);
        },
      });
  }

  loadMore(): void {
    if (this.loadingMore() || !this.hasMore()) {
      return;
    }

    this.loadingMore.set(true);

    this.organizerService
      .getEventCheckInGuests(
        this.eventId,
        this.listParams(this.guests().length),
      )
      .subscribe({
        next: (res) => {
          this.guests.update((list) => [...list, ...res.items]);
          this.total.set(res.total);
          this.loadingMore.set(false);
        },
        error: () => {
          this.loadingMore.set(false);
          this.toastService.show('Could not load more guests.', 'error', 4000);
        },
      });
  }

  private listParams(offset: number) {
    const q = this.search.value.trim();
    const status = this.statusFilter();

    return {
      ...(q ? { q } : {}),
      ...(status !== 'all' ? { status } : {}),
      limit: this.pageSize,
      offset,
    };
  }

  // Replace a guest row in place after a check-in or undo.
  // A row that no longer fits the open filter leaves the list.
  private applyGuest(guest: EventGuestCheckIn | undefined): void {
    if (!guest) return;

    const filter = this.statusFilter();
    const leaves =
      (filter === 'checked_in' && !guest.checked_in) ||
      (filter === 'not_checked_in' && guest.checked_in);

    if (leaves && this.guests().some((g) => g.order_id === guest.order_id)) {
      this.guests.update((list) =>
        list.filter((g) => g.order_id !== guest.order_id),
      );
      this.total.update((t) => Math.max(0, t - 1));
      return;
    }

    this.guests.update((list) =>
      list.map((g) => (g.order_id === guest.order_id ? guest : g)),
    );
  }

  checkInGuest(guest: EventGuestCheckIn): void {
    if (this.busyOrderId()) {
      return;
    }

    this.busyOrderId.set(guest.order_id);

    this.organizerService
      .manualCheckIn(this.eventId, {
        order_id: guest.order_id,
        order_ref: guest.order_ref,
      })
      .subscribe({
        next: (res) => {
          this.busyOrderId.set(null);
          this.showResult(res);
        },
        error: (error) => {
          this.busyOrderId.set(null);
          this.toastService.show(
            this.errorText(error, 'Could not check this guest in.'),
            'error',
            5000,
          );
        },
      });
  }

  undo(guest: EventGuestCheckIn): void {
    if (this.busyOrderId()) {
      return;
    }

    this.busyOrderId.set(guest.order_id);

    this.organizerService.undoCheckIn(this.eventId, guest.order_id).subscribe({
      next: (updated) => {
        this.busyOrderId.set(null);
        this.applyGuest(updated);
        this.refreshStats();

        if (this.result()?.guest?.order_id === guest.order_id) {
          this.result.set(null);
        }

        this.toastService.show(
          `Undid check-in for ${guest.buyer_name}.`,
          'success',
        );
      },
      error: (error) => {
        this.busyOrderId.set(null);
        this.toastService.show(
          this.errorText(error, 'Could not undo this check-in.'),
          'error',
          5000,
        );
      },
    });
  }

  // =========================
  // Display helpers
  // =========================
  // The API sends a colour; fall back to the result name if it is missing.
  resultTone(res: EventCheckInResponse): 'green' | 'amber' | 'red' {
    const color = (res.color ?? '').toLowerCase();
    if (color === 'green' || color === 'amber' || color === 'red') return color;
    if (res.result === 'checked_in') return 'green';
    if (res.result === 'already_checked_in') return 'amber';
    return 'red';
  }

  resultClasses(res: EventCheckInResponse): string {
    switch (this.resultTone(res)) {
      case 'green':
        return 'border-success bg-success/10 text-success-dark';
      case 'amber':
        return 'border-accent bg-accent/30 text-accent-dark';
      default:
        return 'border-danger bg-danger/10 text-danger-dark';
    }
  }

  resultIcon(res: EventCheckInResponse): string {
    switch (this.resultTone(res)) {
      case 'green':
        return 'fa-check-circle';
      case 'amber':
        return 'fa-exclamation-triangle';
      default:
        return 'fa-times-circle';
    }
  }

  resultTitle(result: string): string {
    const titles: Record<string, string> = {
      checked_in: 'Checked in',
      already_checked_in: 'Already checked in',
      wrong_event: 'Wrong event',
      cancelled: 'Booking cancelled',
      not_paid: 'Not paid',
      invalid: 'Invalid code',
    };

    if (titles[result]) return titles[result];

    const s = result.replace(/_/g, ' ');
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  attendeeNames(guest: EventGuestCheckIn): string {
    return (guest.attendees ?? []).map((a) => a.full_name).join(', ');
  }

  private errorText(error: unknown, fallback: string): string {
    const e = error as { error?: { detail?: unknown; message?: string } };

    if (typeof e?.error?.detail === 'string') {
      return e.error.detail;
    }

    return e?.error?.message ?? fallback;
  }
}
