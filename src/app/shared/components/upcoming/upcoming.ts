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
import { catchError, forkJoin, map, of } from 'rxjs';

import { EventListItem, EventModel } from '../../../app-model/model';
import { ExploreService } from '../../../core/services/explore-service/explore-service';

const MAX_SLIDES = 8;

@Component({
  selector: 'app-upcoming',
  imports: [RouterLink, DatePipe],
  templateUrl: './upcoming.html',
  styleUrl: './upcoming.css',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class Upcoming {
  private exploreService = inject(ExploreService);

  events = signal<EventListItem[]>([]);
  startingPrices = signal<Record<string, number>>({});
  isLoading = signal(true);

  private swiperStarted = false;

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

  private loadEvents(): void {
    this.exploreService
      .getEvents({})
      .pipe(
        // The list now comes back paged: { items, total, page, ... }.
        map((response) => response.items),
        catchError((error) => {
          console.error('Failed to load upcoming events:', error);
          return of([] as EventListItem[]);
        }),
      )
      .subscribe((list) => {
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
      .filter((event) => new Date(event.event_date).getTime() >= now)
      .sort(
        (a, b) =>
          new Date(a.event_date).getTime() - new Date(b.event_date).getTime(),
      )
      .slice(0, MAX_SLIDES);
  }

  private loadStartingPrices(events: EventListItem[]): void {
    const missing = events
      .filter((e) => e.event_type === 'paid' && e.starting_price == null)
      .filter((e) => this.startingPrices()[e.uuid] === undefined);

    if (missing.length === 0) {
      return;
    }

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

  private startSwiper(
    swiperEl: HTMLElement & { initialize?: () => void },
  ): void {
    Object.assign(swiperEl, {
      breakpoints: {
        0: { slidesPerView: 1.2, spaceBetween: 16 },
        640: { slidesPerView: 2.2, spaceBetween: 18 },
        1024: { slidesPerView: 3, spaceBetween: 20 },
      },
      navigation: {
        prevEl: '#upcoming-prev',
        nextEl: '#upcoming-next',
      },
      pagination: {
        clickable: true,
      },
    });

    setTimeout(() => swiperEl.initialize?.(), 0);
  }
}
