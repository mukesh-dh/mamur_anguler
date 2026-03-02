import { Component, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Login } from "./auth/login/login";


@Component({
  selector: 'app-root',
  imports: [RouterOutlet, CommonModule, RouterLink,],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly title = signal('mamur');
}
