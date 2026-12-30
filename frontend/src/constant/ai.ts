/** The programs that people use most. Each one needs the client that an administrator has made for them. */
export const AI_PROGRAMS = ['claude', 'vscode', 'codex', 'gemini', 'other'] as const;
export type AiProgram = (typeof AI_PROGRAMS)[number];

const NAME = 'xgrc';
/** The provider takes only addresses that it knows, and this port is in the guide. */
const PORT = 8765;
export const AI_GUIDE = 'docs/ai.md';

/** What to run or to put into the settings of the program. Null when the program asks for the address and the client itself. */
export function setupOf(program: AiProgram, address: string, clientId: string): string | null {
  switch (program) {
    case 'claude':
      return `claude mcp add --transport http --client-id ${clientId} --callback-port ${PORT} ${NAME} ${address}`;
    case 'vscode':
      return JSON.stringify({ servers: { [NAME]: { type: 'http', url: address, oauth: { clientId } } } }, null, 2);
    case 'codex':
      return `codex mcp add ${NAME} --url ${address} --oauth-client-id ${clientId}`;
    case 'gemini':
      return JSON.stringify({ mcpServers: { [NAME]: { httpUrl: address, oauth: { enabled: true, clientId, redirectUri: `http://localhost:${PORT}/oauth/callback`, allowPrivateNetwork: true } } } }, null, 2);
    case 'other':
      return null;
  }
}
