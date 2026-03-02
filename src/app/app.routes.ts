import { Routes } from '@angular/router';
import { Login } from './auth/login/login';
import { ForgotPassword } from './auth/forgot-password/forgot-password';
import { VerifyOtp } from './auth/verify-otp/verify-otp';
import { Component } from '@angular/core';
import { ResetPassword } from './auth/reset-password/reset-password';
import { Dashboard } from './dashboard/dashboard';
import { authGuard } from './guard/auth-guard';


export const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: 'login', component: Login },
  { path: 'forgot-password', component: ForgotPassword },
  { path: 'verify-otp', component: VerifyOtp },
  { path: 'reset-password', component: ResetPassword },
  { path: 'check-user', component: Login },

  // admin routes (to be implemented later)
  { path: 'dashboard', component: Dashboard, canActivate: [authGuard] },
];
