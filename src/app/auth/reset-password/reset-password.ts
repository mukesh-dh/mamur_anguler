import { Component, OnInit, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth-service';
import Swal from 'sweetalert2';


@Component({
  selector: 'app-reset-password',
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './reset-password.html',
  styleUrl: './reset-password.css',
  schemas: [CUSTOM_ELEMENTS_SCHEMA]
})
export class ResetPassword implements OnInit {

  isLoading = false;
  showNewPassword = false;
  showConfirmPassword = false;
  strengthPercent = 0;

  criteria = {
    length: false,
    uppercase: false,
    lowercase: false,
    number: false,
    special: false
  };

  passwordForm = new FormGroup({
    password: new FormControl('', [Validators.required]),
    password_confirmation: new FormControl('', [Validators.required])
  });

  constructor(private authService: AuthService, private router: Router) { }

  ngOnInit() {
    // Guard: redirect if no token
    if (!sessionStorage.getItem('reset_token')) {
      this.router.navigate(['/forgot-password']);
      return;
    }

    // Validate password on every keystroke
    this.passwordForm.get('password')?.valueChanges.subscribe(value => {
      this.validatePassword(value ?? '');
    });
  }

  // ── Password Strength ──────────────────────────────────────────

  validatePassword(password: string) {
    this.criteria.length = password.length >= 6 && password.length <= 15;
    this.criteria.uppercase = /[A-Z]/.test(password);
    this.criteria.lowercase = /[a-z]/.test(password);
    this.criteria.number = /[0-9]/.test(password);
    this.criteria.special = /[@$!%*#?&]/.test(password);

    const validCount = Object.values(this.criteria).filter(Boolean).length;
    this.strengthPercent = (validCount / 5) * 100;
  }

  get passwordMismatch(): boolean {
    const pw = this.passwordForm.get('password')?.value;
    const cpw = this.passwordForm.get('password_confirmation')?.value;
    return !!cpw && pw !== cpw;
  }

  get allCriteriaMet(): boolean {
    return Object.values(this.criteria).every(Boolean);
  }

  isFieldInvalid(field: string): boolean {
    const control = this.passwordForm.get(field);
    return !!(control?.invalid && control?.touched);
  }

  // ── Submit ─────────────────────────────────────────────────────

  onSubmit() {
    this.passwordForm.markAllAsTouched();

    if (this.passwordForm.invalid) return;

    if (!this.allCriteriaMet) {
      Swal.fire({
        icon: 'warning',
        title: 'Weak Password',
        text: 'Please ensure your password meets all the criteria.',
        confirmButtonColor: '#3085d6'
      });
      return;
    }

    if (this.passwordMismatch) {
      Swal.fire({
        icon: 'warning',
        title: 'Mismatch',
        text: 'Passwords do not match. Please correct and try again.',
        confirmButtonColor: '#3085d6'
      });
      return;
    }

    this.isLoading = true;

    const token = sessionStorage.getItem('reset_token')!;
    const userId = sessionStorage.getItem('reset_user_id')!;
    const password = this.passwordForm.value.password!;
    const password_confirmation = this.passwordForm.value.password_confirmation!;

    this.authService.resetPassword(userId, token, password, password_confirmation).subscribe({
      next: () => {
        this.isLoading = false;

        // Clear session
        sessionStorage.removeItem('reset_token');
        sessionStorage.removeItem('reset_user_id');
        sessionStorage.removeItem('reset_username');
        sessionStorage.removeItem('reset_mobile');

        Swal.fire({
          icon: 'success',
          title: 'Password Reset Successful!',
          text: 'Your password has been updated. Redirecting to login...',
          timer: 2000,
          timerProgressBar: true,
          showConfirmButton: false
        }).then(() => {
          this.router.navigate(['/login']);
        });
      },
      error: (err) => {
        this.isLoading = false;

        const errorBody = typeof err.error === 'string'
          ? JSON.parse(err.error)
          : err.error;

        const message = errorBody?.errors?.password?.[0] ||
          errorBody?.message ||
          'Failed to reset password. Please try again.';

        Swal.fire({
          icon: 'error',
          title: 'Reset Failed',
          text: message,
          confirmButtonColor: '#d33'
        });
      }
    });
  }
}
