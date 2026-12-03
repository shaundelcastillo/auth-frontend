import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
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

    // New task form state
    newTitle = '';
    newDescription = '';
    newPriority: TaskPriority = 'medium';
    newStatus: TaskStatus = 'pending';

    // Edit task state
    editingTaskId = signal<number | null>(null);
    editTitle = '';
    editDescription = '';
    editPriority: TaskPriority = 'medium';
    editStatus: TaskStatus = 'pending';

    filteredTasks = computed(() => {
        const filter = this.selectedFilter();
        const all = this.tasks();
        if (filter === 'all') return all;
        return all.filter((t) => t.status === filter);
    });

    ngOnInit(): void {
        this.taskService.loadTasks('all');
        if (!this.currentUser()?.createdAt) {
            this.authService.getCurrentUser().subscribe({
                next: (user) => {
                    if (user?.createdAt) {
                        localStorage.setItem('current_user', JSON.stringify(user));
                    }
                },
                error: () => {},
            });
        }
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
        this.editDescription = task.description ?? '';
        this.editPriority = task.priority;
        this.editStatus = task.status;
    }

    cancelEdit(): void {
        this.editingTaskId.set(null);
    }

    saveEdit(taskId: number): void {
        const trimmedTitle = this.editTitle.trim();
        if (!trimmedTitle) return;

        this.feedbackMessage.set(null);
        this.taskService
            .updateTask(taskId, {
                title: trimmedTitle,
                description: this.editDescription.trim() || null,
                priority: this.editPriority,
                status: this.editStatus,
            })
            .subscribe({
                next: () => {
                    this.editingTaskId.set(null);
                    this.feedbackMessage.set('Task updated.');
                },
            });
    }

    deleteTask(taskId: number): void {
        this.feedbackMessage.set(null);
        this.taskService.deleteTask(taskId).subscribe({
            next: () => {
                if (this.editingTaskId() === taskId) {
                    this.editingTaskId.set(null);
                }
                this.feedbackMessage.set('Task removed.');
            },
        });
    }

    logout(): void {
        this.authService.logout();
    }
}