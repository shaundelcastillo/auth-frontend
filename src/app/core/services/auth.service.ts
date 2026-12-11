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
```[cite: 21]

---

### 2. `src/app/features/dashboard/dashboard.component.ts`

```ts
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService, User, UserGender, UserRole } from '../../core/services/auth.service';
import {
    Task,
    TaskPriority,
    TaskService,
    TaskStatus,
} from '../../core/services/task.service';

@Component({
    selector: 'app-dashboard',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './dashboard.component.html',
})
export class DashboardComponent implements OnInit {
    private authService = inject(AuthService);
    private taskService = inject(TaskService);

    currentUser = this.authService.currentUser;
    isAdmin = this.authService.isAdmin;
    isLoggedIn = this.authService.isLoggedIn;

    tasks = this.taskService.tasks;
    isLoading = this.taskService.isLoading;
    isSaving = this.taskService.isSaving;
    taskError = this.taskService.error;

    pendingCount = this.taskService.pendingCount;
    inProgressCount = this.taskService.inProgressCount;
    completedCount = this.taskService.completedCount;

    selectedFilter = signal<'all' | TaskStatus>('all');
    feedbackMessage = signal<string | null>(null);
    userError = signal<string | null>(null);

    newTitle = '';
    newDescription = '';
    newPriority: TaskPriority = 'medium';
    newStatus: TaskStatus = 'pending';

    editingTaskId = signal<number | null>(null);
    editTitle = '';
    editDescription = '';
    editPriority: TaskPriority = 'medium';
    editStatus: TaskStatus = 'pending';

    users = signal<User[]>([]);
    usersLoading = signal<boolean>(false);
    creatingUser = signal<boolean>(false);

    newUserName = '';
    newUserEmail = '';
    newUserPassword = '';
    newUserRole: UserRole = 'user';
    newUserActive = true;
    newUserGender: UserGender | '' = '';

    editingUserId = signal<number | null>(null);
    editUserName = '';
    editUserRole: UserRole = 'user';
    editUserActive = true;
    editUserGender: UserGender | '' = '';

    filteredTasks = computed(() => {
        const filter = this.selectedFilter();
        const all = this.tasks();
        if (filter === 'all') return all;
        return all.filter((t) => t.status === filter);
    });

    ngOnInit(): void {
        this.taskService.loadTasks('all');
        this.authService.getCurrentUser().subscribe({
            next: (user) => {
                if (user?.role === 'admin') {
                    this.loadUsers();
                }
            },
            error: () => {},
        });
    }

    loadUsers(): void {
        this.usersLoading.set(true);
        this.userError.set(null);
        this.authService.getUsers().subscribe({
            next: (list) => {
                this.users.set(list);
                this.usersLoading.set(false);
            },
            error: (err) => {
                this.usersLoading.set(false);
                this.userError.set(
                    err.error?.error?.message || err.error?.message || 'Failed to load users.'
                );
            },
        });
    }

    addUser(): void {
        const trimmedName = this.newUserName.trim();
        const trimmedEmail = this.newUserEmail.trim();
        const trimmedPassword = this.newUserPassword.trim();
        if (!trimmedName || !trimmedEmail || !trimmedPassword) return;

        this.feedbackMessage.set(null);
        this.userError.set(null);
        this.creatingUser.set(true);

        this.authService
            .createUser({
                name: trimmedName,
                email: trimmedEmail,
                password: trimmedPassword,
                role: this.newUserRole,
                isActive: this.newUserActive,
                gender: this.newUserGender || null,
            })
            .subscribe({
                next: (created) => {
                    if (created) {
                        this.users.update((list) => [created, ...list]);
                    } else {
                        this.loadUsers();
                    }
                    this.newUserName = '';
                    this.newUserEmail = '';
                    this.newUserPassword = '';
                    this.newUserRole = 'user';
                    this.newUserActive = true;
                    this.newUserGender = '';
                    this.creatingUser.set(false);
                    this.feedbackMessage.set('User created successfully.');
                },
                error: (err) => {
                    this.creatingUser.set(false);
                    this.userError.set(
                        err.error?.error?.message || err.error?.message || 'Failed to create user.'
                    );
                },
            });
    }

    startEditUser(user: User): void {
        this.userError.set(null);
        this.editingUserId.set(user.id);
        this.editUserName = user.name;
        this.editUserRole = user.role;
        this.editUserActive = user.isActive;
        this.editUserGender = user.gender ?? '';
    }

    cancelEditUser(): void {
        this.editingUserId.set(null);
    }

    saveUser(userId: number): void {
        const trimmedName = this.editUserName.trim();
        if (!trimmedName) return;

        this.feedbackMessage.set(null);
        this.userError.set(null);
        this.authService
            .updateUser(userId, {
                name: trimmedName,
                role: this.editUserRole,
                isActive: this.editUserActive,
                gender: this.editUserGender || null,
            })
            .subscribe({
                next: (updated) => {
                    this.users.update((list) =>
                        list.map((u) => (u.id === userId ? { ...u, ...updated } : u))
                    );
                    this.editingUserId.set(null);
                    this.feedbackMessage.set('User updated successfully.');
                },
                error: (err) => {
                    this.userError.set(
                        err.error?.error?.message || err.error?.message || 'Failed to update user.'
                    );
                },
            });
    }

    deleteUser(userId: number): void {
        this.feedbackMessage.set(null);
        this.userError.set(null);
        this.authService.deleteUser(userId).subscribe({
            next: () => {
                this.users.update((list) => list.filter((u) => u.id !== userId));
                if (this.editingUserId() === userId) {
                    this.editingUserId.set(null);
                }
                this.feedbackMessage.set('User removed.');
            },
            error: (err) => {
                this.userError.set(
                    err.error?.error?.message || err.error?.message || 'Failed to delete user.'
                );
            },
        });
    }

    setFilter(filter: 'all' | TaskStatus): void {
        this.selectedFilter.set(filter);
    }

    addTask(): void {
        const trimmedTitle = this.newTitle.trim();
        if (!trimmedTitle) return;

        this.feedbackMessage.set(null);
        this.taskService
            .createTask({
                title: trimmedTitle,
                description: this.newDescription.trim() || null,
                priority: this.newPriority,
                status: this.newStatus,
            })
            .subscribe({
                next: () => {
                    this.newTitle = '';
                    this.newDescription = '';
                    this.newPriority = 'medium';
                    this.newStatus = 'pending';
                    this.feedbackMessage.set('Task added successfully.');
                },
            });
    }

    markAsDone(task: Task): void {
        if (task.status === 'completed') return;
        this.feedbackMessage.set(null);

        this.taskService.updateTask(task.id, { status: 'completed' }).subscribe({
            next: () => {
                this.feedbackMessage.set('Task marked as completed.');
            },
        });
    }

    toggleComplete(task: Task): void {
        const nextStatus: TaskStatus =
            task.status === 'completed' ? 'pending' : 'completed';
        this.feedbackMessage.set(null);

        this.taskService.updateTask(task.id, { status: nextStatus }).subscribe({
            next: () => {
                this.feedbackMessage.set(
                    nextStatus === 'completed'
                        ? 'Task marked as completed.'
                        : 'Task moved back to pending.'
                );
            },
        });
    }

    startEdit(task: Task): void {
        this.feedbackMessage.set(null);
        this.editingTaskId.set(task.id);
        this.editTitle = task.title;
        this.edit