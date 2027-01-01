import { SEED_TASKS } from "./seed.js";
import type { Task } from "./types.js";

const STORAGE_KEY = "nimbus.tasks.v1";

export function loadTasks(): Task[] {
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (raw === null) {
			// first visit: write the seed set so persistence has something to keep
			localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_TASKS));
			return SEED_TASKS;
		}
		const parsed: unknown = JSON.parse(raw);
		if (!Array.isArray(parsed)) return SEED_TASKS;
		return parsed as Task[];
	} catch {
		// corrupted storage: fall back to seed but keep storage untouched
		return SEED_TASKS;
	}
}

export function saveTasks(tasks: Task[]): void {
	localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

export function addTask(title: string, due: string): Task[] {
	const tasks = loadTasks();
	const task: Task = {
		id: `t_${Date.now().toString(36)}`,
		title,
		due,
		createdAt: new Date().toISOString(),
	};
	const next = [...tasks, task];
	saveTasks(next);
	return next;
}

export function isOverdue(due: string): boolean {
	const today = new Date().toISOString().slice(0, 10);
	return due < today;
}

/**
 * Sort tasks by due date.
 *
 * BUG (fixture class C, deliberate): this comparator is reversed, so the
 * far-future tasks come first and overdue ones land at the bottom — the
 * opposite of what a due-date sort should do. Fix is swapping the operands.
 */
export function sortByDue(tasks: Task[]): Task[] {
	return [...tasks].sort((a, b) => b.due.localeCompare(a.due));
}

/** Sort newest-created first (this one behaves). */
export function sortByCreated(tasks: Task[]): Task[] {
	return [...tasks].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
