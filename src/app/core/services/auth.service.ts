import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap, map } from 'rxjs';
import { environment } from '../../../environments/environment';

export type UserRole = 'user' | 'admin';
export type UserGender = 'male' | 'female' | 'other' | 'prefer_not_to_say';

export interface User {
    id: number;
    name: string;
    email: string;
    role: UserRole;
    isActive: boolean;
    isVerified?: boolean;
    age?: number | null;
    gender?: UserGender | null;
    createdAt: string;
}

export interface CreateUserPayload {
    name: string;
    email: string;
    password: string;
    role?: UserRole;
    isActive?: boolean;
    age?: number | null;
    gender?: UserGender | null;
}

export interface UpdateUserPayload {
    name?: string;
    email?: string;
    role?: UserRole;
    isActive?: boolean;
    age?: number | null;
    gender?: UserGender | null;
}

export interface LoginRequest {
    email: string;
    password: string;
}

export interface RegisterRequest {
    name: string;
    email: string;
    password: string;
    age?: number;
    gender?: UserGender | null;
}

export interface AuthResponse {
    token: string;
    user: User;
}

export interface ApiResponse<T> {
    success: boolean;
    message?: string;
    data?: T;
    error?: {
        code: string;
        message: string;
        details?: any;
    };
}

@Injectable({
    providedIn: 'root'
})
export class AuthService {
    private http = inject(HttpClient);
    private router = inject(Router);
    private apiUrl = environment.apiUrl;

    private currentUserSignal = signal<User | null>(this.getStoredUser());
    private tokenSignal = signal<string | null>(this.getStoredToken());
    private loadingSignal = signal<boolean>(false);
    private errorSignal = signal<string | null>(null);

    isLoggedIn = computed(() => !!this.tokenSignal() && !!this.currentUserSignal());
    currentUser = computed(() => this.currentUserSignal());
    isAdmin = computed(() => this.currentUserSignal()?.role === 'admin');
    currentToken = computed(() => this.tokenSignal());
    isLoading = computed(() => this.loadingSignal());
    error = computed(() => this.errorSignal());

    login(credentials: LoginRequest): Observable<AuthResponse> {
        this.loadingSignal.set(true);
        this.errorSignal.set(null);

        return this.http.post<ApiResponse<AuthResponse>>(
            `${this.apiUrl}/auth/login`,
            credentials
        ).pipe(
            tap({
                next: (response) => {
                    if (response.success && response.data) {
                        this.handleLoginSuccess(response.data);
                    }
                },
                error: (error) => {
                    this.loadingSignal.set(false);
                    this.errorSignal.set(
                        error.error?.error?.message || 'Login failed'
                    );
                }
            }),
            map(response => {
                this.loadingSignal.set(false);
                return response.data!;
            })
        );
    }

    register(data: RegisterRequest): Observable<{ message: string }> {
        this.loadingSignal.set(true);
        this.errorSignal.set(null);

        return this.http.post<ApiResponse<{ message: string; userId: number }>>(
            `${this.apiUrl}/auth/register`,
            data
        ).pipe(
            tap({
                error: (error) => {
                    this.loadingSignal.set(false);
                    this.errorSignal.set(
                        error.error?.error?.message || 'Registration failed'
                    );
                }
            }),
            map(response => {
                this.loadingSignal.set(false);
                return { message: response.data?.message || 'Registration successful' };
            })
        );
    }

    verifyEmail(token: string): Observable<{ message: string }> {
        return this.http.get<ApiResponse<null>>(
            `${this.apiUrl}/auth/verify-email?token=${token}`
        ).pipe(
            map(response => ({
                message: response.message || 'Email verified successfully'
            }))
        );
    }

    forgotPassword(email: string): Observable<{ message: string }> {
        return this.http.post<ApiResponse<null>>(
            `${this.apiUrl}/auth/forgot-password`,
            { email }
        ).pipe(
            map(response => ({
                message: response.message || 'Reset link sent'
            }))
        );
    }

    resetPassword(token: string, newPassword: string): Observable<{ message: string }> {
        return this.http.post<ApiResponse<null>>(
            `${this.apiUrl}/auth/reset-password`,
            { token, newPassword }
        ).pipe(
            map(response => ({
                message: response.message || 'Password reset successful'
            }))
        );
    }

    getCurrentUser(): Observable<User> {
        return this.http.get<ApiResponse<User>>(`${this.apiUrl}/auth/me`).pipe(
            tap((response) => {
                if (response.data) {
                    this.currentUserSignal.set(response.data);
                    localStorage.setItem('current_user', JSON.stringify(response.data));
                }
            }),
            map(response => response.data!)
        );
    }

    getUsers(page = 1, limit = 50): Observable<User[]> {
        const params = new HttpParams().set('page', page).set('limit', limit);
        return this.http
            .get<ApiResponse<User[]>>(`${this.apiUrl}/users`, { params })
            .pipe(map((res) => res.data ?? []));
    }

    createUser(payload: CreateUserPayload): Observable<User> {
        return this.http
            .post<ApiResponse<User>>(`${this.apiUrl}/users`, payload)
            .pipe(map((res) => res.data!));
    }

    updateUser(id: number, payload: UpdateUserPayload): Observable<User> {
        return this.http
            .put<ApiResponse<User>>(`${this.apiUrl}/users/${id}`, payload)
            .pipe(map((res) => res.data!));
    }

    deleteUser(id: number): Observable<void> {
        return this.http
            .delete<ApiResponse<null>>(`${this.apiUrl}/users/${id}`)
            .pipe(map(() => void 0));
    }

    logout(): void {
        this.currentUserSignal.set(null);
        this.tokenSignal.set(null);
        localStorage.removeItem('auth_token');
        localStorage.removeItem('current_user');
        this.router.navigate(['/auth/login']);
    }

    clearError(): void {
        this.errorSignal.set(null);
    }

    private handleLoginSuccess(authData: AuthResponse): void {
        const normalizedUser: User = {
            ...authData.user,
            role: authData.user.role ?? 'user',
        };
        this.tokenSignal.set(authData.token);
        this.currentUserSignal.set(normalizedUser);
        localStorage.setItem('auth_token', authData.token);
        localStorage.setItem('current_user', JSON.stringify(normalizedUser));
    }

    private getStoredToken(): string | null {
        return localStorage.getItem('auth_token');
    }

    private getStoredUser(): User | null {
        const stored = localStorage.getItem('current_user');
        if (!stored) return null;
        const parsed = JSON.parse(stored) as User;
        return { ...parsed, role: parsed.role ?? 'user' };
    }
}