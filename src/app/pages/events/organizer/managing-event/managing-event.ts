import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, NgClass } from '@angular/common';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import {
  EventModel,
  EventTicketTypeModel,
  UpdateEventModel,
  UpdateTicketTypeModel,
  BookedEventOrderId,
  EventBookingProperty,
  EventCheckInResponse,
  EventGuestCheckIn,
  EventGuestListResponse,
  EventIdCheckInStats,
  CreateEventCheckInStaffRequest,
  CreateEventCheckInStaffResponse,
  EventCheckInStaff,
} from '../../../../app-model/model';
import { ExploreService } from '../../../../core/services/explore-service/explore-service';
import { OrganizerService } from '../../../../core/services/organizer-service/organizer-service';
import { ToastService } from '../../../../core/services/toast-service/toast-service';

type ManageView = 'details' | 'orders' | 'attendees' | 'checkin' | 'edit';

type CheckInTab = 'scan' | 'checked_in' | 'guests' | 'staff';

const VIEWS: ManageView[] = [
  'details',
  'orders',
  'attendees',
  'checkin',
  'edit',
];
// Buyers shown at a time in the attendees tab ("Show more" adds another page).
const ATTENDEE_PAGE = 20;

interface EditableTicket {
  uuid: string;
  sold: number;
  form: FormGroup;
}

@Component({
  selector: 'app-managing-event',
  imports: [DatePipe, NgClass, ReactiveFormsModule, RouterLink],
  templateUrl: './managing-event.html',
})
export class ManagingEvent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private exploreService = inject(ExploreService);
  private organizerService = inject(OrganizerService);
  private formBuilder = inject(FormBuilder);
  private toastService = inject(ToastService);

  private orderId = '';

  // =========================
  // Tabs (shown down the left side)
  // =========================
  readonly tabs: {
    id: ManageView;
    label: string;
    short: string;
    icon: string;
  }[] = [
    {
      id: 'details',
      label: 'Overview',
      short: 'Overview',
      icon: 'fa-chart-pie',
    },
    { id: 'orders', label: 'Orders', short: 'Orders', icon: 'fa-receipt' },
    { id: 'attendees', label: 'Attendees', short: 'Guests', icon: 'fa-users' },
    {
      id: 'checkin',
      label: 'Check-in',
      short: 'Check-in',
      icon: 'fa-user-check',
    },
    { id: 'edit', label: 'Edit event', short: 'Edit', icon: 'fa-pen' },
  ];

  view = signal<ManageView>('details');
  returnView = signal<'orders' | 'attendees'>('orders');

  // =========================
  // Event
  // =========================
  event = signal<EventModel | null>(null);
  isLoading = signal(true);
  loadError = signal('');

  cover = computed(() => this.event()?.image_url ?? '');

  totalSold = computed(() =>
    (this.event()?.ticket_types ?? []).reduce(
      (sum, ticket) => sum + ticket.sold_quantity,
      0,
    ),
  );

  totalCapacity = computed(() =>
    (this.event()?.ticket_types ?? []).reduce(
      (sum, ticket) => sum + ticket.total_quantity,
      0,
    ),
  );

  // amountTotal=computed(()=>(this.event))

  // =========================
  // Orders
  // =========================
  orders = signal<BookedEventOrderId[]>([]);
  ordersLoading = signal(false);
  ordersLoaded = signal(false);
  ordersError = signal('');
  orderSearch = signal('');

  visibleOrders = computed(() => {
    const term = this.orderSearch().trim().toLowerCase();

    return this.orders().filter(
      (order) =>
        !term ||
        order.order_id.toLowerCase().includes(term) ||
        order.buyer.toLowerCase().includes(term) ||
        order.type.toLowerCase().includes(term),
    );
  });

  // =========================
  // Attendees
  // =========================
  bookings = signal<EventBookingProperty[]>([]);
  attendeesLoading = signal(false);
  attendeesLoaded = signal(false);
  attendeesError = signal('');

  selectedOrder = signal<string | null>(null);

  selectedBooking = computed(() => {
    const orderId = this.selectedOrder();

    if (!orderId) {
      return null;
    }

    return (
      this.bookings().find((booking) => booking.order_id === orderId) ?? null
    );
  });

  attendeeSearch = signal('');
  attendeeLimit = signal(ATTENDEE_PAGE);

  // Buyers whose extra attendees are currently revealed.
  expandedOrders = signal<ReadonlySet<string>>(new Set());

  totalAttendees = computed(() =>
    this.bookings().reduce((sum, b) => sum + b.attendees.length, 0),
  );

  visibleBookings = computed(() => {
    const term = this.attendeeSearch().trim().toLowerCase();

    if (!term) {
      return this.bookings();
    }

    return this.bookings().filter(
      (b) =>
        b.buyer_name.toLowerCase().includes(term) ||
        b.buyer_email.toLowerCase().includes(term) ||
        b.order_ref.toLowerCase().includes(term) ||
        b.attendees.some(
          (a) =>
            a.full_name.toLowerCase().includes(term) ||
            a.email.toLowerCase().includes(term),
        ),
    );
  });

  pagedBookings = computed(() =>
    this.visibleBookings().slice(0, this.attendeeLimit()),
  );

  hasMoreBookings = computed(
    () => this.visibleBookings().length > this.attendeeLimit(),
  );

  // =========================
  // Check-in
  // =========================
  checkInStats = signal<EventIdCheckInStats | null>(null);
  checkInGuests = signal<EventGuestCheckIn[]>([]);
  checkInStaff = signal<CreateEventCheckInStaffResponse[]>([]);

  checkInLoading = signal(false);
  checkInStatsLoading = signal(false);
  checkInStaffLoading = signal(false);

  // Staff who already accepted (the "Team" list), with remove.
  acceptedStaff = signal<EventCheckInStaff[]>([]);
  acceptedStaffLoading = signal(false);
  acceptedStaffError = signal('');
  confirmingStaffId = signal<string | null>(null);
  removingStaffId = signal<string | null>(null);

  checkInError = signal('');
  checkInStatsError = signal('');

  // Sub-tabs inside the Check-in tab.
  readonly checkInTabs: { id: CheckInTab; label: string }[] = [
    { id: 'scan', label: 'Scan' },
    { id: 'checked_in', label: 'Checked in' },
    { id: 'guests', label: 'Guests' },
    { id: 'staff', label: 'Staff' },
  ];
  checkInTab = signal<CheckInTab>('scan');

  checkInSearch = signal('');
  checkInStatus = signal<'' | 'checked_in' | 'not_checked_in'>('');

  checkInLimit = 20;
  checkInOffset = signal(0);
  checkInTotal = signal(0);

  manualOrderId = signal('');
  manualOrderRef = signal('');
  scanCode = signal('');

  manualCheckInLoading = signal(false);
  scanCheckInLoading = signal(false);

  staffAdding = signal(false);
  staffError = signal('');
  resendingInviteId = signal<string | null>(null);
  revokingInviteId = signal<string | null>(null);

  lastCheckInResult = signal<EventCheckInResponse | null>(null);
  undoingOrderId = signal<string | null>(null);

  checkInTotalPages = computed(() =>
    Math.max(1, Math.ceil(this.checkInTotal() / this.checkInLimit)),
  );

  checkInCurrentPage = computed(
    () => Math.floor(this.checkInOffset() / this.checkInLimit) + 1,
  );

  checkInProgress = computed(() => {
    const stats = this.checkInStats();
    return stats?.percent ?? 0;
  });

  // =========================
  // Add staff
  staffForm = this.formBuilder.group({
    full_name: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
  });

  // =========================
  // Edit event
  // =========================
  isSaving = signal(false);
  isChangingCover = signal(false);
  savingTicketId = signal<string | null>(null);

  editError = signal('');
  coverUrl = signal<string | null>(null);
  tickets = signal<EditableTicket[]>([]);

  editForm = this.formBuilder.group({
    title: ['', Validators.required],
    host_name: ['', Validators.required],
    description: ['', Validators.required],
    location: ['', Validators.required],
    event_date: ['', Validators.required],
    duration: ['', Validators.required],
  });

  // =========================
  // Lifecycle
  // =========================
  ngOnInit(): void {
    this.orderId = this.route.snapshot.paramMap.get('id') ?? '';

    // /manage-events/:id?tab=orders opens straight on that tab.
    const tab = this.route.snapshot.queryParamMap.get(
      'tab',
    ) as ManageView | null;
    if (tab && VIEWS.includes(tab)) {
      this.view.set(tab);
    }

    if (!this.orderId) {
      this.loadError.set('This event link is incomplete.');
      this.isLoading.set(false);
      return;
    }

    this.load();
  }

  load(): void {
    this.isLoading.set(true);
    this.loadError.set('');

    this.exploreService.getEvent(this.orderId).subscribe({
      next: (event) => {
        this.event.set(event);
        this.initializeEditForm(event);
        this.isLoading.set(false);

        // Load the data for the tab the page opened on.
        this.loadViewData(this.view());
      },

      error: (error) => {
        console.error('Failed to load event details:', error);

        this.loadError.set(
          error?.status === 404
            ? 'We could not find this event. It may have been deleted.'
            : 'We could not load this event. Please try again.',
        );

        this.isLoading.set(false);
      },
    });
  }

  goBack(): void {
    this.router.navigate(['/events/organizer/manage-events']);
  }

  // =========================
  // Navigation
  // =========================
  showView(view: ManageView): void {
    this.view.set(view);
    this.selectedOrder.set(null);
    this.loadViewData(view);

    // Keep the tab in the address so a refresh stays on it.
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab: view },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  private loadViewData(view: ManageView): void {
    if (view === 'orders' && !this.ordersLoaded()) {
      this.loadOrders();
    }

    if (view === 'attendees' && !this.attendeesLoaded()) {
      this.loadAttendees();
    }

    if (view === 'checkin') {
      this.loadCheckInData();
    }
  }

  // =========================
  // Orders
  // =========================
  loadOrders(): void {
    this.ordersLoading.set(true);
    this.ordersError.set('');

    this.organizerService.getEventOrders(this.orderId).subscribe({
      next: (orders) => {
        this.orders.set(orders);
        this.ordersLoaded.set(true);
        this.ordersLoading.set(false);
      },

      error: (error) => {
        console.error('Failed to load event orders:', error);

        this.ordersError.set(
          this.errorText(error, 'Could not load orders for this event.'),
        );

        this.ordersLoading.set(false);
      },
    });
  }

  onOrderSearch(value: string): void {
    this.orderSearch.set(value);
  }

  // =========================
  // Attendees
  // =========================
  loadAttendees(): void {
    this.attendeesLoading.set(true);
    this.attendeesError.set('');

    this.organizerService.getEventBookingProperties(this.orderId).subscribe({
      next: (bookings) => {
        this.bookings.set(bookings);
        this.attendeesLoaded.set(true);
        this.attendeesLoading.set(false);
      },

      error: (error) => {
        console.error('Failed to load event attendees:', error);

        this.attendeesError.set(
          this.errorText(error, 'Could not load attendees for this event.'),
        );

        this.attendeesLoading.set(false);
      },
    });
  }

  viewBooking(
    orderId: string,
    returnTo: 'orders' | 'attendees' = 'orders',
  ): void {
    this.returnView.set(returnTo);
    this.selectedOrder.set(orderId);
    this.view.set('attendees');

    if (!this.attendeesLoaded()) {
      this.loadAttendees();
    }
  }

  backToList(): void {
    this.selectedOrder.set(null);
    this.view.set(this.returnView());
  }

  onAttendeeSearch(value: string): void {
    this.attendeeSearch.set(value);
    this.attendeeLimit.set(ATTENDEE_PAGE);
  }

  showMoreBookings(): void {
    this.attendeeLimit.update((n) => n + ATTENDEE_PAGE);
  }

  toggleExpanded(orderId: string): void {
    this.expandedOrders.update((current) => {
      const next = new Set(current);
      if (next.has(orderId)) {
        next.delete(orderId);
      } else {
        next.add(orderId);
      }
      return next;
    });
  }

  isExpanded(orderId: string): boolean {
    return this.expandedOrders().has(orderId);
  }

  //==========================
  // Checkin
  //===========================
  loadCheckInData(): void {
    this.loadCheckInStats();
    this.loadCheckInGuests();
    this.loadCheckInStaff();
    this.loadAcceptedStaff();
  }

  loadCheckInStats(): void {
    this.checkInStatsLoading.set(true);
    this.checkInStatsError.set('');

    this.organizerService.getEventCheckInStats(this.orderId).subscribe({
      next: (stats) => {
        this.checkInStats.set(stats);
        this.checkInStatsLoading.set(false);
      },
      error: (error) => {
        console.error('Failed to load check-in statistics:', error);
        this.checkInStatsError.set(
          this.errorText(error, 'Could not load check-in statistics.'),
        );
        this.checkInStatsLoading.set(false);
      },
    });
  }

  loadCheckInGuests(): void {
    this.checkInLoading.set(true);
    this.checkInError.set('');

    this.organizerService
      .getEventCheckInGuests(this.orderId, {
        q: this.checkInSearch().trim() || undefined,
        status: this.checkInStatus() || undefined,
        limit: this.checkInLimit,
        offset: this.checkInOffset(),
      })
      .subscribe({
        next: (response) => {
          this.checkInGuests.set(response.items);
          this.checkInTotal.set(response.total);
          this.checkInLoading.set(false);
        },
        error: (error) => {
          console.error('Failed to load check-in guests:', error);
          this.checkInError.set(
            this.errorText(error, 'Could not load the guest list.'),
          );
          this.checkInLoading.set(false);
        },
      });
  }

  onCheckInSearch(value: string): void {
    this.checkInSearch.set(value);
    this.checkInOffset.set(0);
    this.loadCheckInGuests();
  }

  setCheckInStatus(value: '' | 'checked_in' | 'not_checked_in'): void {
    this.checkInStatus.set(value);
    this.checkInOffset.set(0);
    this.loadCheckInGuests();
  }

  setCheckInTab(tab: CheckInTab): void {
    if (this.checkInTab() === tab) {
      return;
    }

    this.checkInTab.set(tab);

    // The Checked in and Guests tabs share one list; the tab picks the filter.
    if (tab === 'checked_in') {
      this.setCheckInStatus('checked_in');
    } else if (tab === 'guests' && this.checkInStatus() === 'checked_in') {
      this.setCheckInStatus('');
    }
  }

  // Number shown on a sub-tab (bookings / people), or null for none.
  checkInTabCount(tab: CheckInTab): number | null {
    const stats = this.checkInStats();

    if (tab === 'checked_in') return stats ? stats.orders_checked_in : null;
    if (tab === 'guests') return stats ? stats.orders_total : null;
    if (tab === 'staff') return this.acceptedStaff().length;
    return null;
  }

  changeCheckInPage(direction: -1 | 1): void {
    const nextOffset = this.checkInOffset() + direction * this.checkInLimit;

    if (nextOffset < 0 || nextOffset >= this.checkInTotal()) {
      return;
    }

    this.checkInOffset.set(nextOffset);
    this.loadCheckInGuests();
  }

  manualCheckIn(): void {
    const orderId = this.manualOrderId().trim();
    const orderRef = this.manualOrderRef().trim();

    if (!orderId || !orderRef || this.manualCheckInLoading()) {
      return;
    }

    this.manualCheckInLoading.set(true);
    this.lastCheckInResult.set(null);

    this.organizerService
      .manualCheckIn(this.orderId, {
        order_id: orderId,
        order_ref: orderRef,
      })
      .subscribe({
        next: (response) => {
          this.lastCheckInResult.set(response);
          this.manualOrderId.set('');
          this.manualOrderRef.set('');
          this.manualCheckInLoading.set(false);
          this.refreshCheckInData();
          this.toastService.show(response.message, 'success');
        },
        error: (error) => {
          this.manualCheckInLoading.set(false);
          this.toastService.show(
            this.errorText(error, 'Could not check in this order.'),
            'error',
            5000,
          );
        },
      });
  }

  scanCheckIn(): void {
    const code = this.scanCode().trim();

    if (!code || this.scanCheckInLoading()) {
      return;
    }

    this.scanCheckInLoading.set(true);
    this.lastCheckInResult.set(null);

    this.organizerService.scanCheckIn(this.orderId, { code }).subscribe({
      next: (response) => {
        this.lastCheckInResult.set(response);
        this.scanCode.set('');
        this.scanCheckInLoading.set(false);
        this.refreshCheckInData();
        this.toastService.show(response.message, 'success');
      },
      error: (error) => {
        this.scanCheckInLoading.set(false);
        this.toastService.show(
          this.errorText(error, 'Could not verify this QR code.'),
          'error',
          5000,
        );
      },
    });
  }

  undoGuestCheckIn(guest: EventGuestCheckIn): void {
    if (!guest.checked_in || this.undoingOrderId()) {
      return;
    }

    this.undoingOrderId.set(guest.order_id);

    this.organizerService.undoCheckIn(this.orderId, guest.order_id).subscribe({
      next: () => {
        this.undoingOrderId.set(null);
        this.toastService.show('Check-in has been undone.', 'success');
        this.refreshCheckInData();
      },
      error: (error) => {
        this.undoingOrderId.set(null);
        this.toastService.show(
          this.errorText(error, 'Could not undo this check-in.'),
          'error',
          5000,
        );
      },
    });
  }

  // Pending (not yet accepted) staff invites, including expired ones.
  loadCheckInStaff(): void {
    this.checkInStaffLoading.set(true);
    this.staffError.set('');

    this.organizerService.getEventCheckInStaff(this.orderId).subscribe({
      next: (invites) => {
        this.checkInStaff.set(invites);
        this.checkInStaffLoading.set(false);
      },
      error: (error) => {
        console.error('Failed to load staff invites:', error);
        this.staffError.set(
          this.errorText(error, 'Could not load staff invites.'),
        );
        this.checkInStaffLoading.set(false);
      },
    });
  }

  loadAcceptedStaff(): void {
    this.acceptedStaffLoading.set(true);
    this.acceptedStaffError.set('');

    this.organizerService.getAcceptedStaffInvites(this.orderId).subscribe({
      next: (staff) => {
        this.acceptedStaff.set(staff);
        this.acceptedStaffLoading.set(false);
      },
      error: (error) => {
        console.error('Failed to load staff:', error);
        this.acceptedStaffError.set(
          this.errorText(error, 'Could not load your staff team.'),
        );
        this.acceptedStaffLoading.set(false);
      },
    });
  }

  // Needs a second tap to confirm.
  removeStaff(member: EventCheckInStaff): void {
    if (this.removingStaffId()) {
      return;
    }

    if (this.confirmingStaffId() !== member.user_id) {
      this.confirmingStaffId.set(member.user_id);
      return;
    }

    this.removingStaffId.set(member.user_id);

    this.organizerService.removeStaff(this.orderId, member.user_id).subscribe({
      next: () => {
        this.acceptedStaff.update((list) =>
          list.filter((item) => item.user_id !== member.user_id),
        );
        this.removingStaffId.set(null);
        this.confirmingStaffId.set(null);
        this.toastService.show(`${member.full_name} was removed.`, 'success');
      },
      error: (error) => {
        this.removingStaffId.set(null);
        this.confirmingStaffId.set(null);
        this.toastService.show(
          this.errorText(error, 'Could not remove this staff member.'),
          'error',
          5000,
        );
      },
    });
  }

  isInviteExpired(invite: CreateEventCheckInStaffResponse): boolean {
    return new Date(invite.expires_at).getTime() <= Date.now();
  }

  // Emails the invite. Re-inviting the same email replaces the earlier invite.
  addCheckInStaff(): void {
    if (this.staffForm.invalid || this.staffAdding()) {
      this.staffForm.markAllAsTouched();
      return;
    }

    const body: CreateEventCheckInStaffRequest = {
      full_name: this.staffForm.controls.full_name.value!.trim(),
      email: this.staffForm.controls.email.value!.trim(),
    };

    this.staffAdding.set(true);
    this.staffError.set('');

    this.organizerService.addEventCheckInStaff(this.orderId, body).subscribe({
      next: (invite) => {
        const email = invite.email.toLowerCase();

        this.checkInStaff.update((list) => [
          invite,
          ...list.filter(
            (item) =>
              item.uuid !== invite.uuid && item.email.toLowerCase() !== email,
          ),
        ]);

        this.staffForm.reset();
        this.staffAdding.set(false);

        this.toastService.show(`Invite sent to ${invite.email}.`, 'success');
      },
      error: (error) => {
        this.staffAdding.set(false);
        this.staffError.set(
          this.errorText(error, 'Could not send this invite.'),
        );
      },
    });
  }

  // New link + restarted expiry. The previous link stops working.
  resendStaffInvite(invite: CreateEventCheckInStaffResponse): void {
    if (this.resendingInviteId()) {
      return;
    }

    this.resendingInviteId.set(invite.uuid);

    this.organizerService
      .resendStaffInvite(this.orderId, invite.uuid)
      .subscribe({
        next: (updated) => {
          this.checkInStaff.update((list) =>
            list.map((item) => (item.uuid === updated.uuid ? updated : item)),
          );
          this.resendingInviteId.set(null);
          this.toastService.show(
            `Invite resent to ${updated.email}.`,
            'success',
          );
        },
        error: (error) => {
          this.resendingInviteId.set(null);
          this.toastService.show(
            this.errorText(error, 'Could not resend this invite.'),
            'error',
            5000,
          );
        },
      });
  }

  revokeStaffInvite(invite: CreateEventCheckInStaffResponse): void {
    if (this.revokingInviteId()) {
      return;
    }

    this.revokingInviteId.set(invite.uuid);

    this.organizerService
      .revokeCheckInStaffInvite(this.orderId, invite.uuid)
      .subscribe({
        next: () => {
          this.checkInStaff.update((list) =>
            list.filter((item) => item.uuid !== invite.uuid),
          );
          this.revokingInviteId.set(null);
          this.toastService.show(
            `Invite for ${invite.full_name} was revoked.`,
            'success',
          );
        },
        error: (error) => {
          this.revokingInviteId.set(null);
          this.toastService.show(
            this.errorText(error, 'Could not revoke this invite.'),
            'error',
            5000,
          );
        },
      });
  }

  private refreshCheckInData(): void {
    this.loadCheckInStats();
    this.loadCheckInGuests();
  }

  // =========================
  // Edit event
  // =========================
  private initializeEditForm(event: EventModel): void {
    this.editForm.reset({
      title: event.title,
      host_name: event.host_name,
      description: event.description,
      location: event.location,
      event_date: this.toLocalInput(event.event_date),
      duration: event.duration,
    });

    this.coverUrl.set(event.image_url);

    this.tickets.set(
      event.ticket_types.map((ticket) => this.toEditable(ticket)),
    );
  }

  saveEdit(): void {
    const event = this.event();

    if (!event) {
      return;
    }

    this.editForm.markAllAsTouched();

    if (this.editForm.invalid) {
      this.editError.set('Please fill in every field.');
      return;
    }

    const value = this.editForm.getRawValue();

    const changes: UpdateEventModel = {
      title: value.title!.trim(),
      host_name: value.host_name!.trim(),
      description: value.description!.trim(),
      location: value.location!.trim(),
      event_date: new Date(value.event_date!).toISOString(),
      duration: value.duration!.trim(),
    };

    this.isSaving.set(true);
    this.editError.set('');

    this.organizerService.updateEvent(event.uuid, changes).subscribe({
      next: (updated) => {
        this.event.set(updated);
        this.initializeEditForm(updated);

        this.toastService.show(
          `Saved changes to "${updated.title}".`,
          'success',
        );

        this.isSaving.set(false);
        this.showView('details');
      },

      error: (error) => {
        console.error('Save failed:', error);

        this.toastService.show(
          this.errorText(error, 'Could not save your changes.'),
          'error',
          5000,
        );

        this.isSaving.set(false);
      },
    });
  }

  changeCover(input: HTMLInputElement): void {
    const event = this.event();
    const file = input.files?.[0];

    if (!event || !file) {
      return;
    }

    this.isChangingCover.set(true);
    this.editError.set('');

    this.organizerService.updateEventImage(event.uuid, file).subscribe({
      next: (updated) => {
        this.event.update((current) =>
          current ? { ...current, image_url: updated.image_url } : current,
        );

        this.coverUrl.set(updated.image_url ?? null);

        this.toastService.show('Cover image updated.', 'success');

        this.isChangingCover.set(false);
        input.value = '';
      },

      error: (error) => {
        console.error('Cover update failed:', error);

        this.toastService.show(
          this.errorText(error, 'Could not update the cover image.'),
          'error',
          5000,
        );

        this.isChangingCover.set(false);
        input.value = '';
      },
    });
  }

  saveTicket(ticket: EditableTicket): void {
    const event = this.event();

    if (!event) {
      return;
    }

    ticket.form.markAllAsTouched();

    if (ticket.form.invalid) {
      this.editError.set(
        ticket.sold > 0
          ? `Check the ticket details. Total quantity cannot be below the ${ticket.sold} already sold.`
          : 'Check the ticket details.',
      );

      return;
    }

    const value = ticket.form.getRawValue();

    const changes: UpdateTicketTypeModel = {
      name: String(value.name).trim(),
      price: Number(value.price),
      total_quantity: Number(value.total_quantity),
    };

    this.savingTicketId.set(ticket.uuid);
    this.editError.set('');

    this.organizerService
      .updateTicketType(event.uuid, ticket.uuid, changes)
      .subscribe({
        next: (updated) => {
          this.event.set(updated);

          const fresh = updated.ticket_types.find(
            (item) => item.uuid === ticket.uuid,
          );

          if (fresh) {
            this.tickets.update((list) =>
              list.map((item) =>
                item.uuid === fresh.uuid ? this.toEditable(fresh) : item,
              ),
            );
          }

          this.toastService.show(
            `Ticket "${changes.name}" updated.`,
            'success',
          );

          this.savingTicketId.set(null);
        },

        error: (error) => {
          console.error('Ticket update failed:', error);

          this.toastService.show(
            this.errorText(error, 'Could not update this ticket.'),
            'error',
            5000,
          );

          this.savingTicketId.set(null);
        },
      });
  }

  // =========================
  // Validation
  // =========================
  hasFieldError(name: string): boolean {
    const control = this.editForm.get(name);
    return !!(control && control.invalid && control.touched);
  }

  hasTicketError(ticket: EditableTicket, name: string): boolean {
    const control = ticket.form.get(name);
    return !!(control && control.invalid && control.touched);
  }

  // =========================
  // Formatting
  // =========================
  formatPrice(amount: number | string): string {
    const value = Number(amount);

    if (!Number.isFinite(value)) {
      return '—';
    }

    return value === 0 ? 'Free' : `₦${value.toLocaleString('en-NG')}`;
  }

  statusLabel(status: string): string {
    if (!status) {
      return 'Unknown';
    }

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

  ticketFill(ticket: EventTicketTypeModel): number {
    return ticket.total_quantity
      ? Math.min(100, (ticket.sold_quantity / ticket.total_quantity) * 100)
      : 0;
  }

  // =========================
  // Helpers
  // =========================
  private toEditable(ticket: EventTicketTypeModel): EditableTicket {
    return {
      uuid: ticket.uuid,
      sold: ticket.sold_quantity,

      form: this.formBuilder.group({
        name: [ticket.name, Validators.required],

        price: [ticket.price, [Validators.required, Validators.min(0)]],

        total_quantity: [
          ticket.total_quantity,
          [
            Validators.required,
            Validators.min(Math.max(ticket.sold_quantity, 1)),
          ],
        ],
      }),
    };
  }

  private errorText(error: unknown, fallback: string): string {
    const e = error as {
      error?: { detail?: unknown; message?: string };
    };

    if (typeof e?.error?.detail === 'string') {
      return e.error.detail;
    }

    return e?.error?.message ?? fallback;
  }

  private toLocalInput(iso: string): string {
    const date = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, '0');

    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }
}
