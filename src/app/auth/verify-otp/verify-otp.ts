import { CommonModule } from '@angular/common';
import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth-service';
import Swal from 'sweetalert2';


@Component({
  selector: 'app-verify-otp',
  imports: [ReactiveFormsModule, CommonModule, RouterLink],
  templateUrl: './verify-otp.html',
  styleUrl: './verify-otp.css',
})
export class VerifyOtp implements OnInit, OnDestroy {

  // ── Flow ───────────────────────────────────────────────────
  flow: 'login' | 'forgot-password' = 'forgot-password';
  userId: string = '';
  username: string = '';
  maskedMobile: string = '';

  // ── OTP State ──────────────────────────────────────────────
  otpForm = new FormGroup({});
  otpValues: string[] = ['', '', '', '', '', ''];
  hasOtpError = false;
  errorMessage = '';

  // ── Loading States ─────────────────────────────────────────
  isLoading = false;
  resendLoading = false;
  resendDisabled = true;
  resendTimer = 60;
  timerInterval: any;

  constructor(
    private authService: AuthService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) { }

  ngOnInit() {
    this.flow = (sessionStorage.getItem('otp_flow') as 'login' | 'forgot-password')
      ?? 'forgot-password';

    if (this.flow === 'login') {
      this.userId = sessionStorage.getItem('login_user_id') ?? '';
      this.username = sessionStorage.getItem('login_username') ?? '';
      this.maskedMobile = sessionStorage.getItem('login_mobile') ?? '';

      if (!this.userId) { this.router.navigate(['/login']); return; }

    } else {
      this.username = sessionStorage.getItem('reset_username') ?? '';
      this.maskedMobile = sessionStorage.getItem('reset_mobile') ?? '';

      if (!this.username) { this.router.navigate(['/forgot-password']); return; }
    }

    this.startResendTimer();
    setTimeout(() => document.getElementById('otp-0')?.focus(), 100);
  }

  // ── OTP Input Handlers ─────────────────────────────────────

  onDigitInput(event: Event, index: number) {
    const input = event.target as HTMLInputElement;
    const val = input.value.replace(/\D/g, '');
    input.value = val.slice(-1);
    this.otpValues[index] = input.value;
    this.hasOtpError = false;

    if (input.value && index < 5) {
      document.getElementById(`otp-${index + 1}`)?.focus();
    }
  }

  onKeyDown(event: KeyboardEvent, index: number) {
    if (event.key === 'Backspace') {
      if (!this.otpValues[index] && index > 0) {
        this.otpValues[index - 1] = '';
        const prev = document.getElementById(`otp-${index - 1}`) as HTMLInputElement;
        if (prev) { prev.value = ''; prev.focus(); }
      } else {
        this.otpValues[index] = '';
      }
    }
  }

  onPaste(event: ClipboardEvent) {
    event.preventDefault();
    const pasted = event.clipboardData?.getData('text').replace(/\D/g, '').slice(0, 6) ?? '';
    pasted.split('').forEach((char, i) => {
      this.otpValues[i] = char;
      const input = document.getElementById(`otp-${i}`) as HTMLInputElement;
      if (input) input.value = char;
    });
    const lastIndex = Math.min(pasted.length, 5);
    document.getElementById(`otp-${lastIndex}`)?.focus();
  }

  // ── Submit ─────────────────────────────────────────────────

  onSubmit() {
    const otp = this.otpValues.join('');

    if (otp.length !== 6) {
      this.hasOtpError = true;
      this.errorMessage = 'Please enter all 6 digits.';
      return;
    }

    this.isLoading = true;
    this.hasOtpError = false;

    if (this.flow === 'login') {
      // ── Login flow ────────────────────────────────────────
      this.authService.verifyLoginOtp(this.userId, otp).subscribe({
        next: (res) => {
          this.isLoading = false;
          const subflow = sessionStorage.getItem('login_subflow');

          if (subflow === 'active_session') {
            localStorage.setItem('token', res.token);
            localStorage.setItem('user', JSON.stringify(res.user));
            this.clearLoginSession();

            Swal.fire({ icon: 'success', title: 'Welcome!', text: 'Login successful.', timer: 1500, showConfirmButton: false })
              .then(() => this.router.navigate(['/dashboard']));
            return;
          }

          if (res.password_set_required) {
            sessionStorage.setItem('set_password_user_id', res.user_id);
            this.clearLoginSession();

            Swal.fire({ icon: 'success', title: 'OTP Verified!', text: 'Please set your password.', timer: 1500, showConfirmButton: false })
              .then(() => this.router.navigate(['/reset-password']));
          } else {
            localStorage.setItem('token', res.token);
            localStorage.setItem('user', JSON.stringify(res.user));
            this.clearLoginSession();

            Swal.fire({ icon: 'success', title: 'Welcome!', text: 'Login successful.', timer: 1500, showConfirmButton: false })
              .then(() => this.router.navigate(['/dashboard']));
          }
        },
        error: (err) => {
          this.isLoading = false;

          try {
            const body = this.parseError(err);
            this.hasOtpError = true;
            this.errorMessage = body?.errors?.otp?.[0] || body?.message || 'Invalid OTP. Please try again.';
            this.clearOtpBoxes();
          } catch (e) {
            Swal.fire({
              icon: 'error',
              title: 'Invalid OTP',
              text: 'OTP verification failed. Please try again.',
              confirmButtonColor: '#d33'
            });
          }
        }
      });

    } else {
      // ── Forgot Password flow ──────────────────────────────
      this.authService.verifyOtp(this.username, otp).subscribe({
        next: (res) => {
          this.isLoading = false;

          // ── DEV: log raw response so you can confirm field names ──
          console.log('OTP verify response:', res);

          // Support common API response shapes:
          // { reset_token, user_id }
          // { token, id }
          // { data: { reset_token, user_id } }
          const data = res?.data ?? res;
          const token = data?.reset_token ?? data?.token ?? null;
          const userId = data?.user_id ?? data?.id ?? null;

          // Guard: ensure we received valid values
          if (!token || !userId) {
            console.error('Missing reset_token or user_id in response:', res);
            Swal.fire({
              icon: 'error',
              title: 'Unexpected Error',
              text: 'Could not retrieve reset credentials. Please try again.',
              confirmButtonColor: '#d33'
            });
            return;
          }

          sessionStorage.setItem('reset_token', String(token));
          sessionStorage.setItem('reset_user_id', String(userId));
          this.clearForgotSession();

          Swal.fire({
            icon: 'success',
            title: 'OTP Verified!',
            text: 'Please reset your password.',
            timer: 1500,
            showConfirmButton: false
          }).then(() => {
            this.router.navigate(['/reset-password']);
          });
        },
        error: (err) => {
          this.isLoading = false;
          const body = this.parseError(err);
          this.hasOtpError = true;
          this.errorMessage = body?.errors?.otp?.[0] || body?.message || 'Invalid OTP. Please try again.';
          this.clearOtpBoxes();
        }
      });
    }
  }

  // ── Resend OTP ─────────────────────────────────────────────

  resendOtp() {
    this.resendLoading = true;

    const resend$ = this.flow === 'login'
      ? this.authService.resendLoginOtp(this.userId)
      : this.authService.resendOtp(this.username);

    resend$.subscribe({
      next: () => {
        this.resendLoading = false;
        this.resetTimer();
        this.clearOtpBoxes();
        Swal.fire({ icon: 'success', title: 'OTP Resent', timer: 1500, showConfirmButton: false });
      },
      error: () => {
        this.resendLoading = false;
        Swal.fire({ icon: 'error', title: 'Failed to resend OTP', confirmButtonColor: '#d33' });
      }
    });
  }

  // ── Timer ──────────────────────────────────────────────────

  startResendTimer() {
    this.resendTimer = 60;
    this.resendDisabled = true;
    this.timerInterval = setInterval(() => {
      if (--this.resendTimer <= 0) {
        clearInterval(this.timerInterval);
        this.resendDisabled = false;
      }
      this.cdr.detectChanges(); // ✅ fixes real-time counter not updating
    }, 1000);
  }

  resetTimer() {
    clearInterval(this.timerInterval);
    this.startResendTimer();
  }

  ngOnDestroy() {
    clearInterval(this.timerInterval);
  }

  // ── Helpers ────────────────────────────────────────────────

  private clearOtpBoxes() {
    this.otpValues = ['', '', '', '', '', ''];
    ['otp-0', 'otp-1', 'otp-2', 'otp-3', 'otp-4', 'otp-5'].forEach(id => {
      const el = document.getElementById(id) as HTMLInputElement;
      if (el) el.value = '';
    });
    document.getElementById('otp-0')?.focus();
    this.cdr.detectChanges();
  }

  private parseError(err: any): any {
    try {
      return typeof err.error === 'string' ? JSON.parse(err.error) : err.error;
    } catch {
      return { message: 'An unexpected error occurred.' };
    }
  }

  private clearLoginSession() {
    ['otp_flow', 'login_subflow', 'login_user_id', 'login_username', 'login_mobile']
      .forEach(key => sessionStorage.removeItem(key));
  }

  private clearForgotSession() {
    ['otp_flow', 'reset_username', 'reset_mobile']
      .forEach(key => sessionStorage.removeItem(key));
  }
}
