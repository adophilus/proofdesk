import type { Task } from "./types.js";

/**
 * Seeded demo board. Due dates are generated relative to "today" so the
 * board always contains overdue, due-soon and future tasks no matter when
 * the demo runs — keeps screenshots and the sort-order scenario realistic.
 */
export function isoDaysFromNow(days: number): string {
	const d = new Date();
	d.setDate(d.getDate() + days);
	return d.toISOString().slice(0, 10);
}

export const SEED_TASKS: Task[] = [
	{
		id: "t_seed_1",
		title: "Ship onboarding email sequence",
		due: isoDaysFromNow(-3),
		createdAt: new Date(Date.now() - 6 * 86_400_000).toISOString(),
	},
	{
		id: "t_seed_2",
		title: "Renew staging TLS certificate",
		due: isoDaysFromNow(-1),
		createdAt: new Date(Date.now() - 4 * 86_400_000).toISOString(),
	},
	{
		id: "t_seed_3",
		title: "Draft Q1 pricing experiments",
		due: isoDaysFromNow(1),
		createdAt: new Date(Date.now() - 3 * 86_400_000).toISOString(),
	},
	{
		id: "t_seed_4",
		title: "Review analytics funnel drop-off",
		due: isoDaysFromNow(5),
		createdAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
	},
	{
		id: "t_seed_5",
		title: "Plan offsite agenda",
		due: isoDaysFromNow(14),
		createdAt: new Date(Date.now() - 1 * 86_400_000).toISOString(),
	},
];
