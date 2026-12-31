import { plural } from './plural.ts';

/** Work through an AI, and the links that it suggests. */
export const aiText = {
  ai: {
    title: 'Connect your AI',
    nav: 'Connect your AI',
    /** What people get. */
    lead: 'Ask what you have to do, fix findings, and map controls in a chat.',
    closed: 'Off',
    closedText: 'AI programs can’t use XGRC.',
    askAdministrator: 'An administrator can turn it on.',
    setting: 'Access for AI',
    clients: 'Client IDs',
    clientsHint: 'From the identity provider, one per line. The first one is in the commands for everybody',
    needClient: 'Add a client ID.',
    turnOn: 'Turn on',
    turnOff: 'Turn off',
    on: 'On',
    by: (person: string) => `by ${person}`,
    program: 'Program',
    programs: { claude: 'Claude Code', vscode: 'VS Code', codex: 'Codex', gemini: 'Gemini CLI', other: 'Another one' },
    where: { claude: 'Run in a terminal', vscode: 'Add to the file .vscode/mcp.json', codex: 'Run in a terminal', gemini: 'Add to the file ~/.gemini/settings.json', other: 'Enter in the settings of the program' },
    client: 'Client ID',
    address: 'Address',
    signIn: 'Sign in with the company account when the program asks.',
    tryIt: 'Then ask: “What do I have to do in XGRC?”',
    limits: 'Rights and data',
    rights: 'The AI has your rights. Approvals, accepted risks and other personal decisions stay on the screen.',
    data: 'Everything that the AI reads goes to the provider of the AI. A local model keeps it in the company.'
  },
  links: {
    title: 'Suggested links',
    empty: 'No suggestions.',
    askAi: 'Ask your AI to map the controls.',
    gaps: 'Nothing fits',
    from: (person: string, origin: string | undefined) => (origin ? `${person} (${origin})` : person),
    edit: 'Edit',
    choose: 'Select',
    chooseAll: 'Select all',
    chooseNone: 'Select none',
    chosen: (count: number) => plural(count, 'link selected', 'links selected'),
    send: 'Send',
    sent: 'Links added',
    remove: 'Remove',
    removeAll: 'Remove selected',
    tooMany: (most: number) => `Up to ${most} links at once.`,
    waitsForApproval: 'Waits for approval',
    nothingFits: (count: number) => `${plural(count, 'control', 'controls')} without a fitting requirement`,
    waiting: (count: number) => plural(count, 'suggested link', 'suggested links'),
    unlinked: (count: number, all: number) => `${count} of ${plural(all, 'control has', 'controls have')} no requirement`
  }
};
