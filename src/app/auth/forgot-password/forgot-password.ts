import { CommonModule } from '@angular/common';
import { Component, ChangeDetectorRef } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth-service';

@Component({
  selector: 'app-forgot-password',
  imports: [ReactiveFormsModule, CommonModule, RouterLink],
  templateUrl: './forgot-password.html',
  styleUrl: './forgot-password.css',
  standalone: true
})
export class ForgotPassword {

  isLoading = false;
  errorMessage = '';

  constructor(
    private authService: AuthService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) { }

  forgotPasswordForm = new FormGroup({
    username: new FormControl('', [Validators.required])
  });

  onSubmit() {
    if (this.forgotPasswordForm.invalid) {
      this.forgotPasswordForm.markAllAsTouched();
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';

    const username = this.forgotPasswordForm.value.username!;

    this.authService.sendOtp(username).subscribe({
      next: (res) => {
        this.isLoading = false;
        // Store username for OTP page use
        sessionStorage.setItem('reset_username', username);
        sessionStorage.setItem('reset_mobile', res.data.mobile);
        // Navigate to OTP page
        this.router.navigate(['/verify-otp']);
      },
      error: (err) => {
        this.isLoading = false;

        if (err?.error?.errors?.identifier?.length) {
          this.errorMessage = err.error.errors.identifier[0];
        } else if (err?.error?.message) {
          this.errorMessage = err.error.message;
        } else {
          this.errorMessage = 'Something went wrong. Please try again.';
        }

        this.cdr.detectChanges(); // 🔥 ADD THIS
      }
    });
  }
}
