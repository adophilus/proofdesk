/// <reference types="vite/client" />

interface ImportMetaEnv {
	/** Backend origin for auth/tickets/agent — see .env.example. */
	readonly VITE_API_URL?: string;
	/** "1" = scripted mock agent stream (src/agent-chat/mock.ts). */
	readonly VITE_AGENT_MOCK?: string;
}

interface ImportMeta {
	readonly env: ImportMetaEnv;
}
