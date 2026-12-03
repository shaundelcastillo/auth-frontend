# Angular 21 Auth & Tasks Frontend

Frontend web application built with Angular standalone components, Signals, Reactive Forms, and RxJS, connected to the Express + TypeORM backend API.

## Live Demo
- **Frontend App:** https://professional-boilerplate.vercel.app
- **Backend API:** https://professional-boilerplate.onrender.com/api
- **Demo Video:** https://youtu.be/3zvvoFjS12I

## Features
- Login & Registration with validation
- Email Verification & Forgot / Reset Password flows
- Protected Dashboard (`canActivate` / auth guard + automatic JWT attachment)
- Tasks CRUD Manager on `/dashboard` (create, toggle status, edit inline, filter by status, delete, and live status counts)
- Modern Angular (Standalone Components, Signals, `@if` / `@for` control flow)

## Tech Stack
- Angular 21
- TypeScript
- RxJS
- Angular Router
- Forms & Reactive Forms
- Signals for reactive state management

## Screenshots
- Login & Registration views (`[Add screenshot]`)
- Email Verification & Reset Password views (`[Add screenshot]`)
- Protected Dashboard & My Tasks CRUD manager (`[Add screenshot]`)

## Setup Instructions
1. Clone the repository:
   
   git clone https://github.com/shaundelcastillo/auth-frontend.git
   cd auth-frontend
   
2. Install dependencies:
   
   npm install
   
3. Update `src/environments/environment.ts` and `src/environments/environment.prod.ts` with your API URL (`https://professional-boilerplate.onrender.com/api`).
4. Start the development server:
   
   ng serve
   
5. Open `http://localhost:4200` (or run `ng build --configuration production` to verify the production bundle).

## Deployment
- **Frontend:** Deployed on Vercel (`https://professional-boilerplate.vercel.app`) with SPA rewrite rules configured in `vercel.json`
- **Backend API:** Hosted on Render (`https://professional-boilerplate.onrender.com`)