import { AgentChatView } from "../agent-chat/ChatPanel";
import { useSeo } from "../lib/seo";

export default function Chat() {
	useSeo({
		title: "Report an issue | ProofDesk",
		description:
			"Describe what went wrong — the agent verifies it against the real product before answering.",
	});
	return (
		<div className="mx-auto h-[calc(100dvh-3.5rem-1px)] max-w-6xl px-4 pt-6 pb-0 sm:px-6">
			<div className="flex h-full min-h-0 flex-col rounded-2xl border border-chip bg-white shadow-card">
				<AgentChatView />
			</div>
		</div>
	);
}
