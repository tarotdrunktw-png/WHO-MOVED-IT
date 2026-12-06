import type { IncomingMessage, ServerResponse } from 'node:http';
export function newInviteCode(): string;
export function createInviteMiddleware(): (req: IncomingMessage, res: ServerResponse, next: () => void) => void;
