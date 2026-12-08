
import { Component, inject, signal } from '@angular/core';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';

import { ContactRequest } from '../../app-model/model';
import { UserService } from '../../core/services/user-service/user-service';
import { ToastService } from '../../core/services/toast-service/toast-service';

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './contact.html',
  styleUrl: './contact.css',
})
export class Contact {
  private formBuilder = inject(NonNullableFormBuilder);
  private userService = inject(UserService);
  private toastService = inject(ToastService);

  submitting = signal(false);

  contactForm = this.formBuilder.group({
    full_name: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    topic: ['General question', Validators.required],
    message: ['', [Validators.required, Validators.maxLength(1000)]],
    website: [''],
  });

  submitContact(): void {
    if (this.contactForm.invalid || this.submitting()) {
      this.contactForm.markAllAsTouched();
      return;
    }

    const data: ContactRequest = {
      ...this.contactForm.getRawValue(),
      full_name: this.contactForm.controls.full_name.value.trim(),
      email: this.contactForm.controls.email.value.trim(),
      message: this.contactForm.controls.message.value.trim(),
      website: this.contactForm.controls.website.value.trim(),
    };

    this.submitting.set(true);

    this.userService.contact(data).subscribe({
      next: (response) => {
        this.toastService.show(
          response.message || 'Your message has been sent successfully.',
          'success',
          4000,
        );

        this.contactForm.reset({
          full_name: '',
          email: '',
          topic: 'General question',
          message: '',
          website: '',
        });

        this.submitting.set(false);
      },
      error: (error) => {
        const message =
          typeof error?.error?.detail === 'string'
            ? error.error.detail
            : error?.error?.message ||
              'We could not send your message. Please try again.';

        this.toastService.show(message, 'error', 5000);
        this.submitting.set(false);
      },
    });
  }
}
