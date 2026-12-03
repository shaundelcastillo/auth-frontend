import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, tap, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from './auth.service';

export type TaskStatus = 'pending' | 'in_progress' | 'completed';
export type TaskPriority = 'low' | 'medium' | 'high';

export interface Task {
    id: number;
    title: string;
    description: string | null;
    status: TaskStatus;
    priority: TaskPriority;
    userId: number;
    createdAt: string;
    updatedAt: string;
}

export interface CreateTaskPayload {
    title: string;
    description?: string | null;
    status?: TaskStatus;
    priority?: TaskPriority;
}

export interface UpdateTaskPayload {
    title?: string;
    description?: string | null;
    status?: TaskStatus;
    priority?: TaskPriority;
}

@Injectable({
    providedIn: 'root',
})
export class TaskService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/tasks`;

    private tasksSignal = signal<Task[]>([]);
    private loadingSignal = signal<boolean>(false);
    private savingSignal = signal<boolean>(false);
    private errorSignal = signal<string | null>(null);

    tasks = computed(() => this.tasksSignal());
    isLoading = computed(() => this.loadingSignal());
    isSaving = computed(() => this.savingSignal());
    error = computed(() => this.errorSignal());

    pendingCount = computed(
        () => this.tasksSignal().filter((t) => t.status === 'pending').length
    );
    inProgressCount = computed(
        () => this.tasksSignal().filter((t) => t.status === 'in_progress').length
    );
    completedCount = computed(
        () => this.tasksSignal().filter((t) => t.status === 'completed').length
    );

    loadTasks(status?: TaskStatus | 'all'): void {
        this.loadingSignal.set(true);
        this.errorSignal.set(null);

        let params = new HttpParams();
        if (status && status !== 'all') {
            params = params.set('status', status);
        }

        this.http
            .get<ApiResponse<Task[]>>(this.apiUrl, { params })
            .subscribe({
                next: (res) => {
                    this.tasksSignal.set(res.data ?? []);
                    this.loadingSignal.set(false);
                },
                error: (err) => {
                    this.loadingSignal.set(false);
                    this.errorSignal.set(
                        err.error?.error?.message || err.error?.message || 'Failed to load tasks'
                    );
                },
            });
    }

    createTask(payload: CreateTaskPayload): Observable<Task> {
        this.savingSignal.set(true);
        this.errorSignal.set(null);

        return this.http.post<ApiResponse<Task>>(this.apiUrl, payload).pipe(
            tap({
                next: (res) => {
                    if (res.data) {
                        this.tasksSignal.update((list) => [res.data!, ...list]);
                    }
                    this.savingSignal.set(false);
                },
                error: (err) => {
                    this.savingSignal.set(false);
                    this.errorSignal.set(
                        err.error?.error?.message || err.error?.message || 'Failed to create task'
                    );
                },
            }),
            map((res) => res.data!)
        );
    }

    updateTask(id: number, payload: UpdateTaskPayload): Observable<Task> {
        this.savingSignal.set(true);
        this.errorSignal.set(null);

        return this.http.put<ApiResponse<Task>>(`${this.apiUrl}/${id}`, payload).pipe(
            tap({
                next: (res) => {
                    if (res.data) {
                        this.tasksSignal.update((list) =>
                            list.map((item) => (item.id === id ? res.data! : item))
                        );
                    }
                    this.savingSignal.set(false);
                },
                error: (err) => {
                    this.savingSignal.set(false);
                    this.errorSignal.set(
                        err.error?.error?.message || err.error?.message || 'Failed to update task'
                    );
                },
            }),
            map((res) => res.data!)
        );
    }

    deleteTask(id: number): Observable<void> {
        this.savingSignal.set(true);
        this.errorSignal.set(null);

        return this.http.delete<ApiResponse<null>>(`${this.apiUrl}/${id}`).pipe(
            tap({
                next: () => {
                    this.tasksSignal.update((list) => list.filter((item) => item.id !== id));
                    this.savingSignal.set(false);
                },
                error: (err) => {
                    this.savingSignal.set(false);
                    this.errorSignal.set(
                        err.error?.error?.message || err.error?.message || 'Failed to delete task'
                    );
                },
            }),
            map(() => void 0)
        );
    }

    clearError(): void {
        this.errorSignal.set(null);
    }
}