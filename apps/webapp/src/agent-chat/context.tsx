import { createContext, type ReactNode, useContext, useMemo } from "react";
import { type AgentChat, useAgentChat } from "./useAgentChat";

interface AgentContextValue {
	chat: AgentChat;
}

const AgentContext = createContext<AgentContextValue | null>(null);

export function useAgent(): AgentContextValue {
	const ctx = useContext(AgentContext);
	if (!ctx) throw new Error("useAgent must be used inside AgentProvider");
	return ctx;
}

export function AgentProvider({ children }: { children: ReactNode }) {
	const chat = useAgentChat();
	const value = useMemo<AgentContextValue>(() => ({ chat }), [chat]);
	return (
		<AgentContext.Provider value={value}>{children}</AgentContext.Provider>
	);
}
