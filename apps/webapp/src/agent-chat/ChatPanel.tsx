import { cn } from "cn";
import {
	ArrowUp,
	History,
	Plus,
	ShieldCheck,
	Square,
	Trash2,
	X,
} from "lucide-react";
import { Component, useState } from "react";
import { Streamdown } from "streamdown";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "@/components/ui/empty";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupText,
	InputGroupTextarea,
} from "@/components/ui/input-group";
import { Message, MessageContent } from "@/components/ui/message";
import {
	MessageScroller,
	MessageScrollerButton,
	MessageScrollerContent,
	MessageScrollerItem,
	MessageScrollerProvider,
	MessageScrollerViewport,
} from "@/components/ui/message-scroller";
import { Spinner } from "@/components/ui/spinner";
import {
	Trace,
	TraceCollapsible,
	TraceCollapsibleContent,
	TraceCollapsibleTrigger,
	TraceDescription,
	TraceIcon,
	TraceLine,
	TraceTitle,
} from "@/components/ui/trace";
import { useAgent } from "./context";
import { AGENT_MOCK } from "./mock";
import { type AgentChatSession, groupSessions, relativeTime } from "./sessions";
import type { ToolPart, Turn } from "./types";
import { toolLabel } from "./types";

const AGENT_NAME = "ProofDesk Agent";

// ——— markdown sanitize ———
// Models write "~$383" for approximations; GFM single-tilde strikethrough turns
// everything between two tildes into <del>. Escape lone tildes (keep ~~ pairs).
function sanitizeMarkdown(text: string): string {
	return text.replace(/(^|[^~\\])~(?!~)/g, "$1\\~");
}

// ——— tool event → thin process line ——

const SUMMARY_BITS: Record<string, string> = {
	triage_report: "report parsed",
	code_scan: "repo scanned",
	webapp_repro: "surface exercised",
	mobile_repro: "surface exercised",
};

/** TEMP diagnostics: bubble the real error instead of blanking the app. */
class SafeToolTrace extends Component<{ part: ToolPart }> {
	state = { err: null as Error | null };
	static getDerivedStateFromError(err: Error) {
		return { err };
	}
	componentDidCatch(err: Error) {
		console.error("[Agent] ToolTrace crashed:", err);
	}
	render() {
		if (this.state.err) {
			return (
				<Trace>
					<TraceLine status="error">
						<TraceTitle>Trace line failed (see console)</TraceTitle>
					</TraceLine>
				</Trace>
			);
		}
		return <ToolTrace part={this.props.part} />;
	}
}

function ToolTrace({ part }: { part: ToolPart }) {
	const label = toolLabel(part.name);

	if (part.state === "start") {
		return (
			<Trace>
				<TraceLine status="running">
					<TraceIcon>
						<Spinner />
					</TraceIcon>
					<TraceTitle>{label}…</TraceTitle>
				</TraceLine>
			</Trace>
		);
	}

	const bit = SUMMARY_BITS[part.name];

	return (
		<Trace>
			<TraceCollapsible>
				<TraceCollapsibleTrigger>
					<TraceLine>
						<TraceIcon>
							<span
								className="size-1.5 rounded-full bg-sky-600"
								aria-hidden="true"
							/>
						</TraceIcon>
						<TraceTitle>{label}</TraceTitle>
						{bit && <TraceDescription>· {bit}</TraceDescription>}
					</TraceLine>
				</TraceCollapsibleTrigger>
				<TraceCollapsibleContent>
					<pre className="overflow-x-auto rounded-lg bg-muted/60 p-2.5 font-mono text-xs text-muted-foreground">
						{JSON.stringify({ args: part.args, result: part.result }, null, 2)}
					</pre>
				</TraceCollapsibleContent>
			</TraceCollapsible>
		</Trace>
	);
}

// ——— one turn ———

function TurnView({ turn, streaming }: { turn: Turn; streaming: boolean }) {
	if (turn.role === "user") {
		const text = turn.parts
			.filter((p) => p.kind === "text")
			.map((p) => (p.kind === "text" ? p.text : ""))
			.join("");
		return (
			<MessageScrollerItem scrollAnchor>
				<Message align="end">
					<MessageContent>
						<div className="max-w-[75%] self-end rounded-2xl rounded-br-md bg-primary px-3.5 py-2 text-sm leading-relaxed font-medium text-primary-foreground">
							{text}
						</div>
					</MessageContent>
				</Message>
			</MessageScrollerItem>
		);
	}
	return (
		<MessageScrollerItem scrollAnchor>
			<Message align="start">
				<MessageContent>
					{turn.parts.map((part) =>
						part.kind === "text" ? (
							<Streamdown
								key={part.id}
								isAnimating={streaming}
								// mermaid omitted: the mermaid package is not installed, so diagrams
								// can never render (2.8.2 equivalent of disableMermaid)
								className="text-sm leading-relaxed [&>*:first-child]:mt-0 [&>*:last-child]:mb-0"
							>
								{sanitizeMarkdown(part.text)}
							</Streamdown>
						) : (
							<SafeToolTrace key={part.id} part={part} />
						),
					)}
					{streaming && turn.parts.length === 0 && (
						<Trace>
							<TraceLine status="running">
								<TraceIcon>
									<Spinner />
								</TraceIcon>
								<TraceTitle>Reading your report…</TraceTitle>
							</TraceLine>
						</Trace>
					)}
				</MessageContent>
			</Message>
		</MessageScrollerItem>
	);
}

// ——— empty state with suggestion chips ———

const SUGGESTIONS = [
	"The checkout button does nothing on Safari 18",
	"Password reset email never arrives",
	"Dashboard shows a NaN total after editing quantity",
];

function EmptyState() {
	const { chat: chatState } = useAgent();
	return (
		<Empty className="py-10">
			<EmptyHeader>
				<EmptyMedia className="bg-primary text-primary-foreground">
					<ShieldCheck aria-hidden="true" />
				</EmptyMedia>
				<EmptyTitle>Report an issue</EmptyTitle>
				<EmptyDescription>
					Describe what went wrong. The agent verifies it against the real
					product before answering — no invented fixes.
				</EmptyDescription>
			</EmptyHeader>
			<EmptyContent>
				<div className="flex flex-wrap justify-center gap-2">
					{SUGGESTIONS.map((s) => (
						<Button
							key={s}
							variant="outline"
							size="sm"
							className="rounded-full font-semibold"
							onClick={() => chatState.send(s)}
						>
							{s}
						</Button>
					))}
				</div>
			</EmptyContent>
		</Empty>
	);
}

// ——— composer ———

// shadcn kbd styling (no dedicated kbd component installed)
const kbdClass =
	"inline-flex h-5 min-w-5 items-center justify-center rounded border border-border bg-muted px-1.5 font-mono text-[10px] font-semibold text-muted-foreground";

function Composer() {
	const { chat: chatState } = useAgent();
	const [draft, setDraft] = useState("");
	const streaming = chatState.status === "streaming";

	function submit() {
		const message = draft.trim();
		if (!message || streaming) return;
		chatState.send(message);
		setDraft("");
	}

	return (
		<div>
			<InputGroup className="gap-0 rounded-2xl border-border bg-background shadow-card focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/20">
				<InputGroupTextarea
					value={draft}
					onChange={(e) => setDraft(e.target.value)}
					onKeyDown={(e) => {
						if (e.key === "Enter" && !e.shiftKey) {
							e.preventDefault();
							submit();
						}
					}}
					placeholder="Describe what went wrong…"
					aria-label="Describe what went wrong"
				/>
				{/* send/stop pinned to the container's bottom-right corner */}
				{streaming ? (
					<InputGroupButton
						variant="destructive"
						size="icon-sm"
						className="absolute right-2.5 bottom-2 rounded-full"
						onClick={chatState.stop}
						aria-label="Stop"
					>
						<Square className="size-3.5" aria-hidden="true" />
					</InputGroupButton>
				) : (
					<InputGroupButton
						variant="default"
						size="icon-sm"
						className="absolute right-2.5 bottom-2 rounded-full"
						onClick={submit}
						disabled={!draft.trim()}
						aria-label="Send"
					>
						<ArrowUp className="size-4" aria-hidden="true" />
					</InputGroupButton>
				)}
				<InputGroupAddon align="block-end" className="gap-1.5">
					{/* hint row collapses on narrow viewports so it can never wrap */}
					<InputGroupText className="hidden min-[400px]:inline-flex min-[400px]:items-center min-[400px]:gap-1.5 text-[10px]">
						<kbd className={kbdClass}>Enter</kbd>
						to send
						<span aria-hidden="true" className="text-muted-foreground/50">
							·
						</span>
						<kbd className={kbdClass}>Shift+Enter</kbd>
						new line
					</InputGroupText>
				</InputGroupAddon>
			</InputGroup>
		</div>
	);
}

// ——— sessions sidebar (shared by the desktop rail and the mobile overlay) ———

function SessionItem({
	session,
	active,
	onNavigate,
}: {
	session: AgentChatSession;
	active: boolean;
	onNavigate?: () => void;
}) {
	const { chat: chatState } = useAgent();
	const [confirm, setConfirm] = useState(false);
	return (
		<div
			className={cn(
				"group relative flex items-center rounded-lg",
				active && "bg-primary/10",
				confirm && "bg-destructive/10",
			)}
		>
			{active && (
				<span
					aria-hidden="true"
					className="absolute top-1.5 bottom-1.5 left-0 w-0.5 rounded-full bg-primary"
				/>
			)}
			<button
				type="button"
				onClick={() => {
					chatState.openSession(session.id);
					onNavigate?.();
				}}
				className="min-w-0 flex-1 rounded-lg py-1.5 pr-1 pl-3 text-left"
			>
				<span
					className={cn(
						"block truncate text-xs",
						active ? "font-bold text-foreground" : "font-medium",
					)}
				>
					{session.title}
				</span>
				<span className="block text-[10px] text-muted-foreground">
					{relativeTime(session.updatedAt)}
				</span>
			</button>
			{/* two-step delete: first click arms (red), second click deletes;
			    hover-revealed on desktop, always visible on touch (no hover) */}
			<button
				type="button"
				onClick={() => {
					if (confirm) {
						chatState.deleteSession(session.id);
						setConfirm(false);
					} else {
						setConfirm(true);
					}
				}}
				onMouseLeave={() => setConfirm(false)}
				aria-label={confirm ? "Confirm delete" : "Delete session"}
				className={cn(
					"mr-1.5 rounded-md p-1 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive focus-visible:opacity-100",
					"opacity-100 sm:opacity-0 sm:group-hover:opacity-100",
					confirm && "text-destructive opacity-100",
				)}
			>
				<Trash2 className="size-3.5" aria-hidden="true" />
			</button>
		</div>
	);
}

function SessionRail({ onNavigate }: { onNavigate?: () => void }) {
	const { chat: chatState } = useAgent();
	const groups = groupSessions(chatState.sessions, {
		today: "Today",
		previous7: "Previous 7 days",
		older: "Older",
	});
	return (
		<div className="flex min-h-0 flex-1 flex-col">
			<div className="p-3">
				<Button
					className="w-full font-bold"
					onClick={() => {
						chatState.newChat();
						onNavigate?.();
					}}
				>
					<Plus className="size-4" aria-hidden="true" />
					New report
				</Button>
			</div>
			<div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
				{groups.length === 0 ? (
					<Empty className="py-8">
						<EmptyTitle className="text-xs text-muted-foreground">
							No previous reports
						</EmptyTitle>
					</Empty>
				) : (
					groups.map((group) => (
						<div key={group.label}>
							<p className="px-2 pt-3 pb-1 text-[10px] font-bold tracking-wide text-muted-foreground uppercase">
								{group.label}
							</p>
							{group.items.map((session) => (
								<SessionItem
									key={session.id}
									session={session}
									active={session.id === chatState.activeSessionId}
									onNavigate={onNavigate}
								/>
							))}
						</div>
					))
				)}
			</div>
		</div>
	);
}

// ——— the chat surface ———

export function AgentChatView() {
	const { chat: chatState } = useAgent();
	const streaming = chatState.status === "streaming";
	const [railOpen, setRailOpen] = useState(false);

	return (
		<div className="relative flex min-h-0 flex-1 flex-col">
			<div className="flex flex-row items-center gap-2.5! border-b border-border/70 pb-3 text-left!">
				<span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
					<ShieldCheck className="size-4.5" aria-hidden="true" />
				</span>
				<div className="text-base font-extrabold">{AGENT_NAME}</div>
				{AGENT_MOCK && (
					<Badge variant="secondary" className="font-mono text-[10px]">
						MOCK
					</Badge>
				)}
				<div className="ml-auto flex items-center gap-1.5">
					{streaming && (
						<Badge variant="secondary" className="gap-1">
							<Spinner className="size-2.5" />
							Verifying…
						</Badge>
					)}
					{/* mobile-only: the rail is hidden < sm, so history gets a header button */}
					<Button
						variant="ghost"
						size="icon-sm"
						className="rounded-full sm:hidden"
						aria-label="Open history"
						onClick={() => setRailOpen(true)}
					>
						<History className="size-4" aria-hidden="true" />
					</Button>
				</div>
			</div>

			<div className="flex min-h-0 flex-1">
				{/* desktop rail */}
				<aside className="hidden w-[230px] shrink-0 flex-col border-r border-border bg-muted/40 sm:flex">
					<SessionRail />
				</aside>

				<div className="flex min-h-0 min-w-0 flex-1 flex-col">
					<div className="min-h-0 flex-1">
						<MessageScrollerProvider autoScroll defaultScrollPosition="end">
							<MessageScroller className="h-full">
								<MessageScrollerViewport
									aria-label={`${AGENT_NAME} conversation`}
									tabIndex={-1}
								>
									<MessageScrollerContent className="mx-auto w-full max-w-2xl px-4 py-4">
										{chatState.turns.length === 0 ? (
											<EmptyState />
										) : (
											chatState.turns.map((turn) => (
												<TurnView
													key={turn.id}
													turn={turn}
													streaming={streaming}
												/>
											))
										)}
									</MessageScrollerContent>
									<MessageScrollerButton direction="end" />
								</MessageScrollerViewport>
							</MessageScroller>
						</MessageScrollerProvider>
					</div>

					<div className="mx-auto w-full max-w-2xl px-4">
						{chatState.sessionDead && (
							<p
								aria-live="polite"
								className="mt-2 rounded-lg bg-muted px-3 py-2 text-xs font-medium text-muted-foreground"
							>
								This conversation's agent memory has expired — the next message
								starts a fresh session.
							</p>
						)}

						{chatState.error && (
							<p className="mt-2 rounded-lg bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
								{chatState.error}
							</p>
						)}
					</div>

					<div className="border-border/70 p-3">
						<div className="mx-auto w-full max-w-2xl">
							<Composer />
						</div>
					</div>
				</div>
			</div>

			{/* mobile: the rail slides over the chat as an overlay */}
			<div
				className={cn(
					"absolute inset-0 z-20 sm:hidden",
					!railOpen && "pointer-events-none",
				)}
				inert={!railOpen}
			>
				<button
					type="button"
					tabIndex={-1}
					aria-label="Close history"
					onClick={() => setRailOpen(false)}
					className={cn(
						"absolute inset-0 bg-black/20 transition-opacity duration-200",
						railOpen ? "opacity-100" : "opacity-0",
					)}
				/>
				<div
					className={cn(
						"absolute inset-y-0 left-0 flex w-72 max-w-[85%] flex-col border-r border-border bg-popover shadow-card transition-transform duration-200 ease-out motion-reduce:transition-none",
						railOpen ? "translate-x-0" : "-translate-x-full",
					)}
				>
					<div className="flex items-center justify-between border-b border-border/70 py-2 pr-2 pl-4">
						<span className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
							Reports
						</span>
						<Button
							variant="ghost"
							size="icon-sm"
							className="rounded-full"
							aria-label="Close history"
							onClick={() => setRailOpen(false)}
						>
							<X className="size-4" aria-hidden="true" />
						</Button>
					</div>
					<SessionRail onNavigate={() => setRailOpen(false)} />
				</div>
			</div>
		</div>
	);
}
