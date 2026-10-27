// Server-only selection point for the current identity provider. Business code
// must depend on this facade and AuthenticatedUser, not Sites header details.
export { getChatGPTUser as getCurrentUser } from "../chatgpt-auth";
export type { AuthenticatedUser } from "./auth-user";
