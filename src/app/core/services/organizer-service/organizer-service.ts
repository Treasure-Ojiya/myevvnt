import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { Observable } from 'rxjs';
import {
  CreateEventModel,
  CreateEventResponse,
  EventModel,
  EventCategories,
  CreateCategory,
  EventListItem,
  UpdateEventModel,
  UpdateTicketTypeModel,
  BookedEventOrderId,
  EventBookingProperty,
  EventCheckInRequest,
  EventCheckInResponse,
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
  getMyEvents(): Observable<EventListItem[]> {
    return this.http.get<EventListItem[]>(`${this.baseUrl}/events/me`);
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

  checkInEvent(
    event_Id: string,
    checkInRequest: EventCheckInRequest,
  ): Observable<EventCheckInResponse> {
    return this.http.post<EventCheckInResponse>(
      `${this.baseUrl}/events/${event_Id}/checkin`,
      checkInRequest,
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

  // TODO: the two bank paths below are guesses. Match them to your Swagger.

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
}
