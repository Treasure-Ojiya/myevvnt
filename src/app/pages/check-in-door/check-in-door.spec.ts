import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CheckInDoor } from './check-in-door';

describe('CheckInDoor', () => {
  let component: CheckInDoor;
  let fixture: ComponentFixture<CheckInDoor>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CheckInDoor]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CheckInDoor);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
