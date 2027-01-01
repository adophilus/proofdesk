export interface Task {
	id: string;
	title: string;
	/** ISO date (YYYY-MM-DD) the task is due */
	due: string;
	/** full ISO timestamp of creation */
	createdAt: string;
}
