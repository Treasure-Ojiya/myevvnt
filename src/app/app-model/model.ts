export type AccountType = 'individual' | 'organization';

export interface RegModel {
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
  password: string;
  account_type: AccountType;
  // Only sent for organization accounts.
  organization?: string;
}

export interface RegResult {
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
  uuid: string;
  bank_name: string;
  bank_account_number: string;
  bank_account_name: string;
  created_at: string;
  role: string;
}

export interface LoginModel {
  email: string;
  password: string;
}

export interface LoginResult {
  status: string;
  message: string;
  access_token: string;
  refresh_token: string;
  token_type: string;
}
export interface ForgotPasswordModel {
  email: string;
}

export interface ForgotPasswordResult {
  status: string;
  message: string;
  reset_token: string;
}

export interface ResetPasswordModel {
  token: string;
  new_password: string;
}

export interface ResetPasswordResult {
  status: string;
  message: string;
}

export interface RefreshResult {
  status: string;
  message: string;
  access_token: string;
  refresh_token: string;
  token_type: string;
}

//////////////////////user details and functions
export interface UserModel {
  uuid: string;
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
  account_type: string;
  organization: string | null;
  bank_name: string;
  bank_code: string;
  bank_account_number: string;
  bank_account_name: string;
  created_at: string;
}

export interface UpdateUserModel {
  first_name?: string;
  last_name?: string;
  phone?: string;
  organization?: string;
}

export interface UpdatePasswordRequest {
  current_password: string;
  new_password: string;
}

// Body for the bank details update: the bank's code, not its name.
export interface UpdateBankDetailsRequest {
  bank_code: string;
  bank_account_number: string;
}

// One bank in the dropdown: show the name, submit the code.
export interface BankItem {
  name: string;
  code: string;
}

// Body for the "resolve account" check (saves nothing).
export interface ResolveBankRequest {
  bank_code: string;
  bank_account_number: string;
}

// The account holder's name, for the user to confirm.
export interface ResolveBankResponse {
  bank_name: string;
  bank_code: string;
  bank_account_number: string;
  bank_account_name: string;
}

export interface UpdateBankDetailsResponse {
  uuid: string;
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
  account_type: string;
  organization: string | null;
  bank_name: string;
  bank_code: string;
  bank_account_number: string;
  bank_account_name: string;
  created_at: string;
}

/////bookings/me
export interface UserBookedTicketResponse {
  uuid: string;
  event: EventTicketBooked;
  ticket_type_id: string;
  quantity: number;
  total_amount: number;
  is_free: boolean;
  status: string;
  created_at: string;
}

export interface EventTicketBooked {
  uuid: string;
  title: string;
  location: string;
  event_date: string;
  images: string | null;
}

////bookings/{order_id}
export interface UserOrderIdBookedTicket {
  uuid: string;
  event: EventTicketBooked;
  ticket_type_id: string;
  quantity: number;
  total_amount: number;
  is_free: boolean;
  status: string;
  created_at: string;
}

////bookings/{order_id}/attendees
export interface UserBookedTicketAttendees {
  uuid: string;
  ticket_index: number;
  full_name: string;
  email: string;
  phone: string;
}

//Contact
export interface ContactRequest {
  full_name: string;
  email: string;
  topic: string;
  message: string;
  website: string;
}

export interface ContactResponse {
  message: string;
}

//////////////////////////////
// Event List and Filters explore template
/////////////////////////////
export interface EventListItem {
  uuid: string;
  title: string;
  description: string;
  location: string;
  event_date: string;
  duration: string;
  event_type: string;
  status: string;
  featured: boolean;
  tickets_sold: number;
  total_available: number;
  image_url: string | null;

  // Added by the frontend after fetching event details.
  starting_price?: number | null;
}

export interface EventListFilters {
  search?: string;
  location?: string;
  category_id?: string;
  event_type?: 'free' | 'paid';
  featured?: boolean;
  page?: number;
  page_size?: number;
}

export interface EventListResponse {
  items: EventListItem[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

// =========================
// Cart (the queue)
// =========================
export interface CartQueueRequest {
  event_id: string;
  ticket_type_id: string;
  quantity: number;
}
// An attendee as saved on a cart item. Partial progress is allowed.
export interface CartAttendee {
  full_name: string;
  email: string;
  phone: string;
}
export interface CartEvent {
  uuid: string;
  title: string;
  location: string;
  event_date: string;
  image_url: string | null;
}

export interface CartTicketType {
  uuid: string;
  name: string;
  price: number;
  available_quantity: number;
}

export interface CartItem {
  uuid: string;
  event: CartEvent;
  ticket_type: CartTicketType;
  quantity: number;
  attendees: CartAttendee[];
  forms_needed: number;
  created_at: string;
  updated_at: string;
}

// Body for PATCH /cart/{cart_item_id}. Both fields are optional.
export interface UpdateCartItemModel {
  quantity?: number;
  attendees?: CartAttendee[];
}

//Recommended for users; based on prevously purchased category of ticket
export interface UserRecommended {
  uuid: string;
  title: string;
  description: string;
  location: string;
  event_date: string;
  duration: string;
  event_type: string;
  status: string;
  featured: boolean;
  tickets_sold: number;
  total_available: number;
  image_url: string;
}

// display of qr for attendees
// has a params:order_id, and a response of a qr image(png) and a qr code string. The qr code string is what is scanned for check-in.
export interface EventQR {
  //i do not know how to write a field for imgages, the swagger has dropdown for image/png
}

//incase a register user is added or invited to work as a check-in staff for an organizer
export interface UserEventCheckIn {
  event_id: string;
  title: string;
  event_date: string;
  location: string;
}

// =========================
// Payment
// =========================
// Body for POST /bookings/. One attendee per ticket.
export interface BookingAttendeeUser {
  full_name: string;
  email: string;
  confirm_email: string; // must match email
  phone: string;
}

export interface BookingModel {
  event_id: string;
  ticket_type_id: string;
  quantity: number;
  attendees: BookingAttendeeUser[];
}

export interface BookingDetailsResponse {
  uuid: string;
  event: BookingDetails;
  ticket_type_id: string;
  quantity: number;
  total_amount: number;
  is_free: boolean;
  status: string;
  created_at: string;
}

export interface BookingDetails {
  uuid: string;
  title: string;
  location: string;
  event_date: string;
  images: string[];
}

/// not in use, I think
export interface BookingPayment {
  uuid: string;
  order_id: string;
  amount: number;
  status: string;
  provider: string;
  reference: string;
  created_at: string;
}
/////////////////

// Response of POST /bookings/{order_id}/pay/paystack.
// Send the user to authorization_url to pay.
export interface PaystackInitResponse {
  order_id: string;
  authorization_url: string;
  access_code: string;
  reference: string;
  amount: number;
  message: string;
}

// Body for POST /bookings/{order_id}/pay.
export interface PayBookingModel {
  provider: string; // for example 'manual'
  reference: string;
}

/////////////////////////////////////////////
// Organizer Admin Models/Tools. Organizer-Service handles...
///To create an event, the organizer must provide the following information.
export interface OrganizerDashboardSummary {
  total_revenue: number;
  available_balance: number;
  pending: number;
  total_events: number;
}

export interface CreateEventModel {
  title: string;
  host_name: string;
  host_phone: string;
  organization?: string;
  description: string;
  location: string;
  event_date: string;
  duration: string;
  event_type: 'free' | 'paid';
  status: 'draft' | 'published';
  featured: boolean;
  image_url?: string | null;
  category_ids?: string[]; // keep if backend accepts it
  ticket_types?: CreateTicketTypeModel[];
}

// Used for property name(ticket_types) of CreateEventModel.
export interface CreateTicketTypeModel {
  name: string;
  price: number;
  total_quantity: number;
}

// Get/Post; An array. Used also for property name(categories) of CreateEventModel. Used in manage-events to display the categories available for an event,
// and in explore to filter events by category; the backend returns an array of EventCategories.
// and event-details to display the category of an event.
export interface EventCategories {
  uuid: string;
  name: string;
  created_at: string;
}

// Body for POST /categories/. This is what the backend expects when creating a new category. For organizers.
export interface CreateCategory {
  name: string;
}

// Body response for details of an event(result of GET/post/patch). This is what the backend returns...
export interface EventModel {
  uuid: string;
  title: string;
  host_name: string;
  host_phone: string;
  description: string;
  location: string;
  event_date: string;
  duration: string;
  event_type: string;
  status: string;
  featured: boolean;
  organizer?: EventOrganizerModel;
  categories: EventCategories[];
  image_url: string | null;
  ticket_types: EventTicketTypeModel[];
  created_at: string;
  updated_at: string;
}

export interface CreateEventResponse {
  event: EventModel;
  requires_featured_payment: boolean;
  featured_payment_url: string | null;
  featured_payment_reference: string | null;
}

// Ticket type details for an event. Used as property(ticket_types) of EventModel and in the event list.
export interface EventTicketTypeModel {
  uuid: string;
  name: string;
  price: number;
  total_quantity: number;
  sold_quantity: number;
  available_quantity: number;
}

//If the event is hosted by an organizer, the organizer's details are included in the event details. If user is registered an organizer
// Used for property name(organizer) of EventModel and in the event list.
export interface EventOrganizerModel {
  uuid: string;
  first_name: string;
  last_name: string;
  organization: string;
}

// Body for PATCH /events/{event_id}. All fields are optional.
export interface UpdateEventModel {
  title?: string;
  host_name?: string;
  description?: string;
  location?: string;
  event_date?: string;
  duration?: string;
  event_type?: string;
  status?: string;
  category_ids?: string[];
}
export interface UpdateEventImageModel {
  image: File;
}
export interface UpdateTicketTypeModel {
  name?: string;
  price?: number;
  total_quantity?: number;
}
export interface UpdateToFeaturedRequest {
  featured: boolean;
}
export interface FeaturePaymentResponse {
  event_id: string;
  authorization_url: string;
  reference: string;
  amount: number;
}

export interface OrganizerOrderDetails {
  order_id: string;
  event: string;
  buyer: string;
  tickets: number;
  total: number;
  type: string;
  status: string;
  date: string;
}

// Used in to read(GET) orders for organizers(events/{event_id}/orders)
export interface BookedEventOrderId {
  order_id: string;
  event: string;
  buyer: string;
  tickets: number;
  total: string;
  type: string;
  status: string;
  date: string;
}

/// Used to read(GET) attendees for a specific order(events/{event_id}/attendees)
export interface EventBookingProperty {
  order_id: string;
  order_ref: string;
  buyer_name: string;
  buyer_email: string;
  ticket_type: string;
  quantity: number;
  total_amount: number;
  status: string;
  checked_in: boolean;
  checked_in_at: string;
  booked_at: string;
  attendees: EventOrderIdAttendees[];
  date: string;
}

// Used for property name(attendees) of EventBookingProperty
// //Opens in a modal
export interface EventOrderIdAttendees {
  uuid: string;
  ticket_index: number;
  full_name: string;
  email: string;
  phone: string;
}

export interface EventCheckInRequestManual {
  order_id: string;
  order_ref: string;
}

export interface EventCheckInRequestScan {
  code: string;
}

export interface EventAttendeesToCheckIn {
  uuid: string;
  ticket_index: number | string;
  full_name: string;
  email: string;
  phone: string;
}

export interface EventGuestCheckIn {
  order_id: string;
  order_ref: string;
  buyer_name: string;
  buyer_email: string;
  ticket_type: string;
  quantity: number;
  status: string;
  checked_in: boolean;
  checked_in_at: string | null;
  checked_in_by: string | null;
  booked_at: string;
  attendees: EventAttendeesToCheckIn[];
}

export interface EventCheckInResponse {
  result: string;
  color: string;
  message: string;
  guest: EventGuestCheckIn;
}

export interface EventGuestListResponse {
  items: EventGuestCheckIn[];
  total: number;
  limit: number;
  offset: number;
}

export interface EventGuestListParams {
  q?: string;
  status?: 'checked_in' | 'not_checked_in';
  limit?: number;
  offset?: number;
}

export interface EventIdCheckInStats {
  tickets_checked_in: number;
  tickets_total: number;
  orders_checked_in: number;
  orders_total: number;
  percent: number;
}

export interface EventCheckInStaff {
  user_id: string;
  full_name: string;
  email: string;
  added_at: string;
}

export interface CreateEventCheckInStaffRequest {
  full_name: string;
  email: string;
}

// Staff invite (POST/GET /events/{id}/staff/invites, resend).
// The API returns `uuid`, not `user_id`.
export interface CreateEventCheckInStaffResponse {
  uuid: string;
  full_name: string;
  email: string;
  status: string;
  expires_at: string;
  created_at: string;
}

// GET /staff-invites/{token}  (public, for the invite landing page)
export interface GetStaffTokenResponse {
  event_id: string;
  event_title: string;
  event_date: string;
  location: string;
  image_url: string;
  invited_by: string;
  full_name: string;
  email: string;
  expires_at: string;
}

// POST /staff-invites/{token}/accept and items of GET /check-in/events
export interface ValidateStaffAcceptTokenResponse {
  event_id: string;
  title: string;
  event_date: string;
  location: string;
}

export type UndoCheckInResponse = EventGuestCheckIn;

export interface PayoutRequest {
  amount: number;
}
export interface PayoutResponse {
  uuid: string;
  date: string;
  event: string;
  amount: number;
  status: string; 
  type: string; 
}