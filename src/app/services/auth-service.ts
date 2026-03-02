import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class AuthService {

  private apiUrl = 'http://127.0.0.1:8000/api';

  constructor(private http: HttpClient) { }

  checkUser(identifier: string) {
    return this.http.post<any>(`${this.apiUrl}/check-user`, { identifier: identifier });
  }

  login(username: string, password: string) {
    return this.http.post<any>(`${this.apiUrl}/login`, { identifier: username, password });
  }


  sendOtp(identifier: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/forgot-password/send-otp`, { identifier });
  }

  verifyOtp(identifier: string, otp: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/forgot-password/verify-otp`, { identifier, otp });
  }

  resendOtp(identifier: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/forgot-password/resend-otp`, { identifier });
  }

  sendSessionOtp(userId: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/send-session-otp`, { user_id: userId });
  }

  verifyLoginOtp(userId: string, otp: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/verify-otp`, { user_id: userId, otp });
  }

  // Resend for login flow (uses user_id)
  resendLoginOtp(userId: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/resend-otp`, { user_id: userId });
  }

  resetPassword(userId: string, token: string, password: string, password_confirmation: string) {
    return this.http.post(`${this.apiUrl}/forgot-password/reset`, {
      user_id: userId,
      reset_token: token,
      password,
      password_confirmation
    });
  }
}
