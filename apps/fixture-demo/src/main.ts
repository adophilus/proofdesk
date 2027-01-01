import "./styles.css";
import {
	addTask,
	isOverdue,
	loadTasks,
	sortByCreated,
	sortByDue,
} from "./store.js";
import type { Task } from "./types.js";

/** querySelector that throws with the selector in the message — keeps types non-null */
function req<T extends Element>(selector: string): T {
	const el = document.querySelector<T>(selector);
	if (!el) throw new Error(`Nimbus: required DOM node missing: ${selector}`);
	return el;
}

const listEl = req<HTMLUListElement>("#task-list");
const countEl = req<HTMLSpanElement>("#task-count");
const composerEl = req<HTMLElement>("#composer");
const newTitleEl = req<HTMLInputElement>("#new-title");
const newDueEl = req<HTMLInputElement>("#new-due");
const newBtn = req<HTMLButtonElement>("#btn-new-task");
const addBtn = req<HTMLButtonElement>("#btn-add");
const sortEl = req<HTMLSelectElement>("#sort-select");

function render(tasks: Task[]): void {
	const sorted =
		sortEl.value === "due" ? sortByDue(tasks) : sortByCreated(tasks);
	countEl.textContent = `${tasks.length} task${tasks.length === 1 ? "" : "s"}`;
	listEl.replaceChildren(
		...sorted.map((t) => {
			const li = document.createElement("li");
			li.className = "task";
			li.dataset.taskId = t.id;
			li.dataset.title = t.title;
			li.dataset.due = t.due;
			const title = document.createElement("span");
			title.className = "title";
			title.textContent = t.title;
			const due = document.createElement("span");
			due.className = isOverdue(t.due) ? "due overdue" : "due";
			due.textContent = isOverdue(t.due) ? `${t.due} · overdue` : t.due;
			li.append(title, due);
			return li;
		}),
	);
}

newBtn.addEventListener("click", () => {
	composerEl.hidden = !composerEl.hidden;
	if (!composerEl.hidden) newTitleEl.focus();
});

addBtn.addEventListener("click", () => {
	const title = newTitleEl.value.trim();
	if (!title) return;
	const due = newDueEl.value || new Date().toISOString().slice(0, 10);
	render(addTask(title, due));
	newTitleEl.value = "";
	composerEl.hidden = true;
});

sortEl.addEventListener("change", () => render(loadTasks()));

render(loadTasks());
