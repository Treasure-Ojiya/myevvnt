import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { Observable } from 'rxjs';
import {
  CreateEventModel,
  CreateEventResponse,
  EventModel,
  EventCategories,
  CreateCategory,
  EventListItem,
  EventListResponse,
  EventListFilters,
  UpdateEventModel,
  UpdateTicketTypeModel,
  BookedEventOrderId,
  EventBookingProperty,
  UpdateToFeaturedRequest,
  FeaturePaymentResponse,
  UpdateUserModel,
  UserModel,
  UpdatePasswordRequest,
  UpdateBankDetailsRequest,
  UpdateBankDetailsResponse,
  BankItem,
  ResolveBankRequest,
  ResolveBankResponse,
  OrganizerDashboardSummary,
  OrganizerOrderDetails,
  EventCheckInRequestManual,
  EventCheckInRequestScan,
  EventCheckInResponse,
  EventGuestListResponse,
  EventGuestListParams,
  EventIdCheckInStats,
  EventCheckInStaff,
  CreateEventCheckInStaffRequest,
  CreateEventCheckInStaffResponse,
  GetStaffTokenResponse,
  ValidateStaffAcceptTokenResponse,
  UndoCheckInResponse,
  PayoutResponse,
  PayoutRequest,
} from '../../../app-model/model';

@Injectable({
  providedIn: 'root',
})
export class OrganizerService {
  private baseUrl = environment.BASE_URL;

  constructor(private http: HttpClient) {}

  getDashboardSummary(): Observable<OrganizerDashboardSummary> {
    return this.http.get<OrganizerDashboardSummary>(
      `${this.baseUrl}/organizer/summary`,
    );
  }

  createEvent(
    eventData: CreateEventModel,
    image: File,
  ): Observable<CreateEventResponse> {
    const formData = new FormData();

    formData.append('data', JSON.stringify(eventData));
    formData.append('image', image);

    return this.http.post<CreateEventResponse>(
      `${this.baseUrl}/events/`,
      formData,
    );
  }
  getMyEvents(filters: EventListFilters = {}): Observable<EventListResponse> {
    let params = new HttpParams();

    if (filters.search) params = params.set('search', filters.search);

    params = params
      .set('page', String(filters.page ?? 1))
      .set('page_size', String(filters.page_size ?? 12));

    return this.http.get<EventListResponse>(`${this.baseUrl}/events/me`, {
      params,
    });
  }

  updateEvent(
    eventId: string,
    changes: UpdateEventModel,
  ): Observable<EventModel> {
    return this.http.patch<EventModel>(
      `${this.baseUrl}/events/${eventId}`,
      changes,
    );
  }

  deleteEvent(eventId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/events/${eventId}`);
  }

  updateEventImage(eventId: string, image: File): Observable<EventModel> {
    const formData = new FormData();
    formData.append('image', image);

    return this.http.patch<EventModel>(
      `${this.baseUrl}/events/${eventId}/image`,
      formData,
    );
  }

  updateTicketType(
    eventId: string,
    ticketTypeId: string,
    changes: UpdateTicketTypeModel,
  ): Observable<EventModel> {
    return this.http.patch<EventModel>(
      `${this.baseUrl}/events/${eventId}/ticket-types/${ticketTypeId}`,
      changes,
    );
  }

  featureEvent(
    eventId: string,
    request: UpdateToFeaturedRequest,
  ): Observable<EventModel> {
    return this.http.patch<EventModel>(
      `${this.baseUrl}/events/${eventId}/feature`,
      request,
    );
  }

  payForEvent(eventId: string): Observable<FeaturePaymentResponse> {
    return this.http.post<FeaturePaymentResponse>(
      `${this.baseUrl}/events/${eventId}/feature/pay`,
      {},
    );
  }

  ////////////////////////////////////////manage events

  // POST /events/{event_id}/publish: publish a draft event public.
  publishEvent(eventId: string): Observable<EventModel> {
    return this.http.post<EventModel>(
      `${this.baseUrl}/events/${eventId}/publish`,
      {},
    );
  }

  getEventCategory(): Observable<EventCategories[]> {
    return this.http.get<EventCategories[]>(`${this.baseUrl}/categories/`);
  }

  newEventCategory(newCategory: CreateCategory): Observable<EventCategories> {
    return this.http.post<EventCategories>(
      `${this.baseUrl}/categories/`,
      newCategory,
    );
  }

  getOrganizerOrder(): Observable<OrganizerOrderDetails[]> {
    return this.http.get<OrganizerOrderDetails[]>(
      `${this.baseUrl}/organizer/orders`,
    );
  }

  // 1. Fetch the list for the table
  getEventOrders(event_id: string): Observable<BookedEventOrderId[]> {
    return this.http.get<BookedEventOrderId[]>(
      `${this.baseUrl}/events/${event_id}/orders`,
    );
  }

  // 2. Fetch the rich details for the modal
  getEventBookingProperties(
    event_Id: string,
  ): Observable<EventBookingProperty[]> {
    return this.http.get<EventBookingProperty[]>(
      `${this.baseUrl}/events/${event_Id}/attendees`,
    );
  }

  getMyProfile(): Observable<UserModel> {
    return this.http.get<UserModel>(`${this.baseUrl}/auth/me`);
  }

  updateMyProfile(changes: UpdateUserModel): Observable<UserModel> {
    return this.http.patch<UserModel>(`${this.baseUrl}/auth/me`, changes);
  }

  updatePassword(request: UpdatePasswordRequest): Observable<unknown> {
    return this.http.post<unknown>(`${this.baseUrl}/auth/me/password`, request);
  }

  // Banks for the dropdown: show the name, submit the code.
  getBanks(): Observable<BankItem[]> {
    return this.http.get<BankItem[]>(
      `${this.baseUrl}/auth/me/bank-details/banks`,
    );
  }

  // Returns the account holder's name for the user to confirm. Saves nothing.
  resolveBank(request: ResolveBankRequest): Observable<ResolveBankResponse> {
    return this.http.post<ResolveBankResponse>(
      `${this.baseUrl}/auth/me/bank-details/resolve`,
      request,
    );
  }

  // PATCH: saves the bank code and account number.
  updateBankDetails(
    request: UpdateBankDetailsRequest,
  ): Observable<UpdateBankDetailsResponse> {
    return this.http.patch<UpdateBankDetailsResponse>(
      `${this.baseUrl}/auth/me/bank-details`,
      request,
    );
  }
  // Manual check-in using the order ID and reference.
  manualCheckIn(
    event_id: string,
    request: EventCheckInRequestManual,
  ): Observable<EventCheckInResponse> {
    return this.http.post<EventCheckInResponse>(
      `${this.baseUrl}/events/${event_id}/check-in/manual`,
      request,
    );
  }

  // QR check-in using the scanned QR code.
  scanCheckIn(
    event_id: string,
    request: EventCheckInRequestScan,
  ): Observable<EventCheckInResponse> {
    return this.http.post<EventCheckInResponse>(
      `${this.baseUrl}/events/${event_id}/check-in/scan`,
      request,
    );
  }

  // Retrieve guests, with search, status filtering and pagination.
  getEventCheckInGuests(
    event_id: string,
    filters: EventGuestListParams = {},
  ): Observable<EventGuestListResponse> {
    let params = new HttpParams();

    if (filters.q) params = params.set('q', filters.q);
    if (filters.status) params = params.set('status', filters.status);
    if (filters.limit !== undefined) {
      params = params.set('limit', filters.limit);
    }
    if (filters.offset !== undefined) {
      params = params.set('offset', filters.offset);
    }

    return this.http.get<EventGuestListResponse>(
      `${this.baseUrl}/events/${event_id}/guests`,
      { params },
    );
  }

  // Check-in statistics.
  getEventCheckInStats(event_id: string): Observable<EventIdCheckInStats> {
    return this.http.get<EventIdCheckInStats>(
      `${this.baseUrl}/events/${event_id}/check-in/stats`,
    );
  }

  // Undo a guest/order check-in.
  undoCheckIn(
    event_id: string,
    order_id: string,
  ): Observable<UndoCheckInResponse> {
    return this.http.post<UndoCheckInResponse>(
      `${this.baseUrl}/events/${event_id}/check-in/${order_id}/undo`,
      {},
    );
  }

  // Host/admin: pending invites (includes expired ones, compare expires_at).
  getEventCheckInStaff(
    event_id: string,
  ): Observable<CreateEventCheckInStaffResponse[]> {
    return this.http.get<CreateEventCheckInStaffResponse[]>(
      `${this.baseUrl}/events/${event_id}/staff/invites`,
    );
  }

  // Host/admin: emails an invite. Same email again replaces the earlier invite.
  addEventCheckInStaff(
    event_id: string,
    body: CreateEventCheckInStaffRequest,
  ): Observable<CreateEventCheckInStaffResponse> {
    return this.http.post<CreateEventCheckInStaffResponse>(
      `${this.baseUrl}/events/${event_id}/staff/invites`,
      body,
    );
  }

  // Returns the updated invite (new expires_at), not void.
  resendStaffInvite(
    event_id: string,
    invite_id: string,
  ): Observable<CreateEventCheckInStaffResponse> {
    return this.http.post<CreateEventCheckInStaffResponse>(
      `${this.baseUrl}/events/${event_id}/staff/invites/${invite_id}/resend`,
      {},
    );
  }

  revokeCheckInStaffInvite(
    event_id: string,
    invite_id: string,
  ): Observable<void> {
    return this.http.delete<void>(
      `${this.baseUrl}/events/${event_id}/staff/invites/${invite_id}`,
    );
  }

  getAcceptedStaffInvites(event_id: string): Observable<EventCheckInStaff[]> {
    return this.http.get<EventCheckInStaff[]>(
      `${this.baseUrl}/events/${event_id}/staff`,
    );
  }

  removeStaff(
    event_id: string,
    user_id: string,
  ): Observable<{ message?: string }> {
    return this.http.delete<{ message?: string }>(
      `${this.baseUrl}/events/${event_id}/staff/${user_id}`,
    );
  }

  // Staff removes themselves. Was /staff/{id}/invites/me.
  leaveEvent(event_id: string): Observable<void> {
    return this.http.delete<void>(
      `${this.baseUrl}/events/${event_id}/staff/me`,
    );
  }

  // Staff app event picker. Returns a list (was getMyStaffInviteForEvent, /check-in/event).
  getMyStaffEvents(): Observable<ValidateStaffAcceptTokenResponse[]> {
    return this.http.get<ValidateStaffAcceptTokenResponse[]>(
      `${this.baseUrl}/check-in/events`,
    );
  }

  // Public, no login. Replaces getStaffInviteToken (that endpoint isn't in the swagger).
  // 404 revoked/replaced, 410 expired/already accepted.
  previewStaffInvite(token: string): Observable<GetStaffTokenResponse> {
    return this.http.get<GetStaffTokenResponse>(
      `${this.baseUrl}/staff-invites/${token}`,
    );
  }

  // Logged-in email must match invited email (403 otherwise).
  // Was `/staff/invites/${token}accept` (wrong prefix, missing slash).
  acceptStaffInvite(
    token: string,
  ): Observable<ValidateStaffAcceptTokenResponse> {
    return this.http.post<ValidateStaffAcceptTokenResponse>(
      `${this.baseUrl}/staff-invites/${token}/accept`,
      {},
    );
  }

  requestPayout(body: PayoutRequest): Observable<PayoutResponse> {
    return this.http.post<PayoutResponse>(
      `${this.baseUrl}/organizer/payouts`,
      body,
    );
  }

  // The organizer's own payout requests. 200.
  getPayouts(): Observable<PayoutResponse[]> {
    return this.http.get<PayoutResponse[]>(`${this.baseUrl}/organizer/payouts`);
  }
}
