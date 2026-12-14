import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  GetStaffTokenResponse,
  ValidateStaffAcceptTokenResponse,
} from '../../app-model/model'; // adjust path
import { AuthService } from '../../core/services/auth-service/auth-service'; // adjust path
import { OrganizerService } from '../../core/services/organizer-service/organizer-service'; // adjust path
import { ToastService } from '../../core/services/toast-service/toast-service'; // adjust path

type InviteState = 'loading' | 'ready' | 'invalid' | 'accepted';

@Component({
  selector: 'app-staff-invite',
  imports: [DatePipe, RouterLink],
  templateUrl: './staff-invite.html',
})
export class StaffInvite implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private organizerService = inject(OrganizerService);
  private toastService = inject(ToastService);
  private authService = inject(AuthService);

  token = '';

  state = signal<InviteState>('loading');
  invite = signal<GetStaffTokenResponse | null>(null);
  accepted = signal<ValidateStaffAcceptTokenResponse | null>(null);

  // Why the invite can't be used (404 / 410).
  invalidTitle = signal('');
  invalidMessage = signal('');

  isAccepting = signal(false);
  acceptError = signal('');

  isLoggedIn = signal(this.authService.isAuthenticated());
  // 403: logged in, but with a different email than the one invited.
  wrongAccount = signal(false);

  ngOnInit(): void {
    // Works for /staff-invite/:token and /staff-invite?token=...
    this.token =
      this.route.snapshot.paramMap.get('token') ??
      this.route.snapshot.queryParamMap.get('token') ??
      '';

    if (!this.token) {
      this.showInvalid(
        'Invite link is incomplete',
        'Open the link from your invite email again.',
      );
      return;
    }

    this.loadInvite();
  }

  loadInvite(): void {
    this.state.set('loading');

    this.organizerService.previewStaffInvite(this.token).subscribe({
      next: (invite) => {
        this.invite.set(invite);
        this.state.set('ready');
      },
      error: (error) => {
        const status = (error as { status?: number })?.status;

        if (status === 404) {
          this.showInvalid(
            'This invite is no longer valid',
            'It was revoked or replaced by a newer invite. Check your email for the latest link, or ask the organizer to send a new one.',
          );
        } else if (status === 410) {
          this.showInvalid(
            'This invite has expired or was already used',
            'Ask the organizer to resend the invite, or open the event from your check-in events if you already accepted.',
          );
        } else {
          this.showInvalid(
            'We could not load this invite',
            this.errorText(error, 'Check your connection and try again.'),
          );
        }
      },
    });
  }

  accept(): void {
    if (this.isAccepting()) {
      return;
    }

    this.isAccepting.set(true);
    this.acceptError.set('');
    this.wrongAccount.set(false);

    this.organizerService.acceptStaffInvite(this.token).subscribe({
      next: (event) => {
        this.accepted.set(event);
        this.state.set('accepted');
        this.isAccepting.set(false);
        this.toastService.show(
          `You're now check-in staff for ${event.title}.`,
          'success',
        );
      },
      error: (error) => {
        const status = (error as { status?: number })?.status;
        this.isAccepting.set(false);

        if (status === 401) {
          this.isLoggedIn.set(false);
          this.acceptError.set(
            'Log in or create an account to accept this invite.',
          );
        } else if (status === 403) {
          this.wrongAccount.set(true);
          this.acceptError.set(
            `This invite was sent to ${this.invite()?.email}. Log in with that email address to accept it.`,
          );
        } else if (status === 404 || status === 410) {
          this.loadInvite(); // shows the matching invalid message
        } else {
          this.acceptError.set(
            this.errorText(error, 'Could not accept this invite. Try again.'),
          );
        }
      },
    });
  }

  // Your login page resumes sessionStorage 'postLoginRedirect' after sign-in.
  goToAuth(mode: 'login' | 'register'): void {
    sessionStorage.setItem('postLoginRedirect', this.router.url);

    this.router.navigate(['/auth/authentication'], {
      queryParams: {
        ...(mode === 'register' ? { mode: 'register' } : {}),
        email: this.invite()?.email,
      },
    });
  }

  // guestGuard bounces logged-in users to /home, so log out first.
  switchAccount(): void {
    this.authService.logoutUser().subscribe({
      next: () => this.goToAuth('login'),
      error: () => this.goToAuth('login'),
    });
  }

  // Adjust to wherever the staff app's event picker lives.
  goToCheckIn(): void {
    this.router.navigate(['/profile'], { queryParams: { tab: 'check-in' } });
  }

  private showInvalid(title: string, message: string): void {
    this.invalidTitle.set(title);
    this.invalidMessage.set(message);
    this.state.set('invalid');
  }

  private errorText(error: unknown, fallback: string): string {
    const e = error as { error?: { detail?: unknown; message?: string } };

    if (typeof e?.error?.detail === 'string') {
      return e.error.detail;
    }

    return e?.error?.message ?? fallback;
  }
}
