export { cn } from "cn";

// ——— markdown sanitize ———
// Models write "~$383" for approximations; GFM single-tilde strikethrough turns
// everything between two tildes into <del>. Escape lone tildes (keep ~~ pairs).
export function sanitizeMarkdown(text: string): string {
	return text.replace(/(^|[^~\\])~(?!~)/g, "$1\\~");
}
