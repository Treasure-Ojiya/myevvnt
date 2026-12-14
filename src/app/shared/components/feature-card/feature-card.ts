import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { catchError, map, of, switchMap, forkJoin } from 'rxjs';
import { EventListItem, EventModel } from '../../../app-model/model';
import { ExploreService } from '../../../core/services/explore-service/explore-service';

const MAX_SLIDES = 8;

@Component({
  selector: 'app-feature-card',
  imports: [RouterLink, DatePipe],
  templateUrl: './feature-card.html',
  styleUrl: './feature-card.css',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class FeatureCard {
  private exploreService = inject(ExploreService);

  events = signal<EventListItem[]>([]);
  isLoading = signal(true);

  startingPrices = signal<Record<string, number>>({});

  // True when there are featured events, false when we fall back to the
  // next upcoming events so the home page is never empty.
  showingFeatured = signal(true);

  private swiperStarted = false;

  // The slider only exists once there are events, so it is set up when the
  // element appears, not in ngAfterViewInit.
  @ViewChild('swiper')
  set swiperRef(ref: ElementRef | undefined) {
    if (ref && !this.swiperStarted) {
      this.swiperStarted = true;
      this.startSwiper(ref.nativeElement);
    }
  }

  constructor() {
    this.loadEvents();
  }

  private loadStartingPrices(events: EventListItem[]): void {
    const missing = events
      .filter((e) => e.event_type === 'paid' && e.starting_price == null)
      .filter((e) => this.startingPrices()[e.uuid] === undefined);

    if (missing.length === 0) return;

    forkJoin(
      missing.map((e) =>
        this.exploreService.getEvent(e.uuid).pipe(
          map((full) => ({
            id: e.uuid,
            price: this.cheapestTicket(full),
          })),
          catchError(() => of(null)),
        ),
      ),
    ).subscribe((results) => {
      this.startingPrices.update((current) => {
        const next = { ...current };

        for (const result of results) {
          if (result && result.price !== null) {
            next[result.id] = result.price;
          }
        }

        return next;
      });
    });
  }

  private cheapestTicket(event: EventModel): number | null {
    const available = event.ticket_types.filter(
      (t) => t.available_quantity > 0,
    );
    const pool = available.length ? available : event.ticket_types;
    return pool.length ? Math.min(...pool.map((t) => t.price)) : null;
  }

  priceFor(event: EventListItem): number | null {
    return event.starting_price ?? this.startingPrices()[event.uuid] ?? null;
  }

  formatPrice(amount: number): string {
    return `₦${amount.toLocaleString('en-NG')}`;
  }

  private loadEvents(): void {
    this.exploreService
      .getEvents({ featured: true })
      .pipe(
        switchMap((featured) =>
          featured.items.length > 0
            ? of({ list: featured.items, isFeatured: true })
            : this.exploreService
                .getEvents({})
                .pipe(map((all) => ({ list: all.items, isFeatured: false }))),
        ),
        catchError((error) => {
          console.error('Failed to load home events:', error);
          return of({ list: [] as EventListItem[], isFeatured: false });
        }),
      )
      .subscribe(({ list, isFeatured }) => {
        this.showingFeatured.set(isFeatured);

        const upcomingEvents = this.upcoming(list);

        this.events.set(upcomingEvents);
        this.isLoading.set(false);

        this.loadStartingPrices(upcomingEvents);
      });
  }

  // Events that have not happened yet, soonest first.
  private upcoming(list: EventListItem[]): EventListItem[] {
    const now = Date.now();

    return list
      .filter((e) => new Date(e.event_date).getTime() >= now)
      .sort((a, b) => a.event_date.localeCompare(b.event_date))
      .slice(0, MAX_SLIDES);
  }

  private startSwiper(
    swiperEl: HTMLElement & { initialize?: () => void },
  ): void {
    Object.assign(swiperEl, {
      breakpoints: {
        0: { slidesPerView: 1.2, spaceBetween: 16 },
        640: { slidesPerView: 2.2, spaceBetween: 18 },
        1024: { slidesPerView: 3, spaceBetween: 20 },
      },
    });

    // Wait a tick so the slides are in the DOM before Swiper reads them.
    setTimeout(() => swiperEl.initialize?.(), 0);
  }
}