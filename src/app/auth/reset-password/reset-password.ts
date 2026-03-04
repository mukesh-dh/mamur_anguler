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
    const userId = sessionStorage.getItem('reset_user_id');
    const token = sessionStorage.getItem('reset_token');
    const flowType = sessionStorage.getItem('password_flow'); // 'set' | 'reset' | null

    // 'set' flow only needs userId, 'reset' flow needs both
    const isSetFlow = flowType === 'set';

    if (!userId || (!isSetFlow && !token)) {
      this.router.navigate(['/forgot-password']);
      return;
    }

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
      Swal.fire({ icon: 'warning', title: 'Weak Password', text: 'Please ensure your password meets all the criteria.', confirmButtonColor: '#3085d6' });
      return;
    }

    if (this.passwordMismatch) {
      Swal.fire({ icon: 'warning', title: 'Mismatch', text: 'Passwords do not match.', confirmButtonColor: '#3085d6' });
      return;
    }

    this.isLoading = true;

    const userId = sessionStorage.getItem('reset_user_id')!;
    const token = sessionStorage.getItem('reset_token')!;
    const flowType = sessionStorage.getItem('password_flow');
    const password = this.passwordForm.value.password!;
    const password_confirmation = this.passwordForm.value.password_confirmation!;

    // ✅ Choose API call based on flow
    const request$ = flowType === 'set'
      ? this.authService.setPassword(userId, password, password_confirmation)        // Flow 1
      : this.authService.resetPassword(userId, token, password, password_confirmation); // Flow 2

    request$.subscribe({
      next: () => {
        this.isLoading = false;

        // Clear all possible session keys
        ['reset_token', 'reset_user_id', 'reset_username', 'reset_mobile',
          'set_password_user_id', 'password_flow']
          .forEach(key => sessionStorage.removeItem(key));

        Swal.fire({
          icon: 'success',
          title: flowType === 'set' ? 'Password Set!' : 'Password Reset!',
          text: 'Your password has been updated. Redirecting to login...',
          timer: 2000,
          timerProgressBar: true,
          showConfirmButton: false
        }).then(() => this.router.navigate(['/login']));
      },
      error: (err) => {
        this.isLoading = false;
        const errorBody = typeof err.error === 'string' ? JSON.parse(err.error) : err.error;
        const message = errorBody?.errors?.password?.[0] || errorBody?.message || 'Failed. Please try again.';

        Swal.fire({ icon: 'error', title: 'Failed', text: message, confirmButtonColor: '#d33' });
      }
    });
  }
}
