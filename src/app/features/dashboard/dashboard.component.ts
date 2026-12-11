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