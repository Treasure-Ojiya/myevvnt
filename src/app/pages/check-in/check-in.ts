import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ValidateStaffAcceptTokenResponse } from '../../app-model/model'; // adjust path
import { OrganizerService } from '../../core/services/organizer-service/organizer-service'; // adjust path
import { ToastService } from '../../core/services/toast-service/toast-service'; // adjust path

// Staff app event picker: events this user was added to as check-in staff.
@Component({
  selector: 'app-check-in',
  imports: [DatePipe, RouterLink],
  templateUrl: './check-in.html',
})
export class CheckIn implements OnInit {
  private organizerService = inject(OrganizerService);
  private toastService = inject(ToastService);

  events = signal<ValidateStaffAcceptTokenResponse[]>([]);
  loading = signal(true);
  error = signal('');

  // Leave needs a second tap to confirm.
  confirmingId = signal<string | null>(null);
  leavingId = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');

    this.organizerService.getMyStaffEvents().subscribe({
      next: (events) => {
        this.events.set(events);
        this.loading.set(false);
      },
      error: (error) => {
        console.error('Failed to load check-in events:', error);
        this.error.set('We could not load your check-in events.');
        this.loading.set(false);
      },
    });
  }

  leave(event: ValidateStaffAcceptTokenResponse): void {
    if (this.leavingId()) {
      return;
    }

    if (this.confirmingId() !== event.event_id) {
      this.confirmingId.set(event.event_id);
      return;
    }

    this.leavingId.set(event.event_id);

    this.organizerService.leaveEvent(event.event_id).subscribe({
      next: () => {
        this.events.update((list) =>
          list.filter((item) => item.event_id !== event.event_id),
        );
        this.leavingId.set(null);
        this.confirmingId.set(null);
        this.toastService.show(`You left ${event.title}.`, 'success');
      },
      error: (error) => {
        console.error('Failed to leave event:', error);
        this.leavingId.set(null);
        this.confirmingId.set(null);
        this.toastService.show(
          'Could not leave this event. Try again.',
          'error',
          5000,
        );
      },
    });
  }

  month(iso: string): string {
    return iso
      ? new Date(iso).toLocaleDateString('en-NG', { month: 'short' })
      : '';
  }

  day(iso: string): string {
    return iso ? String(new Date(iso).getDate()) : '';
  }
}
