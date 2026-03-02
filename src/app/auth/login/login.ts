import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth-service';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, CommonModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.css',
  schemas: [CUSTOM_ELEMENTS_SCHEMA]
})
export class Login {

  showPassword = false;
  isLoading = false;
  isCheckingUser = false;

  loginForm = new FormGroup({
    username: new FormControl('', [Validators.required]),
    password: new FormControl('', [Validators.required])
  });

  constructor(private authService: AuthService, private router: Router) { }

  // ── Auto-check on 8 digit input ────────────────────────────────

  onUsernameInput(event: Event) {
    const input = event.target as HTMLInputElement;

    // Only allow digits
    input.value = input.value.replace(/\D/g, '').slice(0, 8);
    this.loginForm.get('username')?.setValue(input.value, { emitEvent: false });

    if (input.value.length === 8) {
      this.checkUser(input.value);
    }
  }

  private checkUser(identifier: string) {
    this.isCheckingUser = true;

    this.authService.checkUser(identifier).subscribe({
      next: (res) => {
        this.isCheckingUser = false;

        if (res.otp_required) {
          // No password set → OTP sent by API → redirect to verify-otp
          sessionStorage.setItem('login_username', identifier);
          sessionStorage.setItem('login_user_id', res.user.id);
          sessionStorage.setItem('login_mobile', res.user.mobile ?? '');
          sessionStorage.setItem('otp_flow', 'login');
          sessionStorage.setItem('login_subflow', 'no_password');

          Swal.fire({
            icon: 'info',
            title: 'OTP Sent',
            text: res.message || 'OTP sent to your registered mobile number.',
            timer: 2500,
            timerProgressBar: true,
            showConfirmButton: false
          }).then(() => {
            this.router.navigate(['/verify-otp']);
          });

        } else if (res.password_set) {
          // ✅ Password is set → do nothing, let user type password
          document.getElementById('exampleInputPassword1')?.focus();
        }
      },
      error: (err) => {
        this.isCheckingUser = false;
        const body = typeof err.error === 'string' ? JSON.parse(err.error) : err.error;

        Swal.fire({
          icon: 'error',
          title: 'User Not Found',
          text: body?.message || 'No account found with this username.',
          confirmButtonColor: '#d33'
        });

        // Clear username so user can retype
        this.loginForm.get('username')?.setValue('');
        document.getElementById('exampleInputEmail1')?.focus();
      }
    });
  }

  // ── Submit ─────────────────────────────────────────────────────

  onSubmit() {
    this.loginForm.markAllAsTouched();
    if (this.loginForm.invalid) return;

    this.isLoading = true;

    const { username, password } = this.loginForm.value;

    this.authService.login(username!, password!).subscribe({
      next: (res) => {
        this.isLoading = false;

        // Active session detected → confirm with OTP
        if (res.confirm_otp) {
          Swal.fire({
            icon: 'warning',
            title: 'Active Session Found',
            text: res.message,
            showCancelButton: true,
            confirmButtonText: 'Continue with OTP',
            cancelButtonText: 'Cancel',
            confirmButtonColor: '#3085d6',
            cancelButtonColor: '#d33'
          }).then((result) => {
            if (result.isConfirmed) {
              // ✅ NOW send the OTP after user confirms
              this.authService.sendSessionOtp(res.user.id).subscribe({
                next: (otpRes) => {
                  if (otpRes.success) {
                    sessionStorage.setItem('login_user_id', res.user.id);
                    sessionStorage.setItem('login_mobile', res.user.mobile ?? '');
                    sessionStorage.setItem('login_username', this.loginForm.value.username!);
                    sessionStorage.setItem('otp_flow', 'login');
                    sessionStorage.setItem('login_subflow', 'active_session');

                    Swal.fire({
                      icon: 'info',
                      title: 'OTP Sent',
                      text: 'OTP sent to your registered mobile number.',
                      timer: 2000,
                      timerProgressBar: true,
                      showConfirmButton: false
                    }).then(() => {
                      this.router.navigate(['/verify-otp']);
                    });

                  } else {
                    Swal.fire({
                      icon: 'error',
                      title: 'Failed to Send OTP',
                      text: otpRes.error || 'Please try again.',
                      confirmButtonColor: '#d33'
                    });
                  }
                },
                error: () => {
                  Swal.fire({
                    icon: 'error',
                    title: 'Error',
                    text: 'Could not send OTP. Please try again.',
                    confirmButtonColor: '#d33'
                  });
                }
              });
            }
          });
          return;
        }

        // ✅ Successful login
        localStorage.setItem('token', res.token);
        localStorage.setItem('user', JSON.stringify(res.user));

        Swal.fire({
          icon: 'success',
          title: 'Welcome!',
          text: 'Login successful.',
          timer: 1500,
          timerProgressBar: true,
          showConfirmButton: false
        }).then(() => {
          this.router.navigate(['/dashboard']);
        });
      },
      error: (err) => {
        this.isLoading = false;
        const body = typeof err.error === 'string' ? JSON.parse(err.error) : err.error;

        // Account locked
        if (err.status === 423) {
          Swal.fire({
            icon: 'error',
            title: 'Account Locked',
            text: body?.errors?.password?.[0] || 'Your account is locked. Please try again later.',
            confirmButtonColor: '#d33'
          });
          return;
        }

        const message = body?.errors?.password?.[0] ||
          body?.errors?.identifier?.[0] ||
          body?.message ||
          'Invalid credentials. Please try again.';

        Swal.fire({
          icon: 'error',
          title: 'Login Failed',
          text: message,
          confirmButtonColor: '#d33'
        });
      }
    });
  }

  togglePassword() {
    this.showPassword = !this.showPassword;
  }
}
