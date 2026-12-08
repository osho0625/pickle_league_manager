export const BCRYPT_COST: number;
export function pinIssue(pin: unknown): 'MISSING' | 'TOO_SHORT' | 'TOO_LONG' | 'CONTROL_CHAR' | null;
export function hashPin(pin: string): string;
export function buildSetDevPinSql(hash: string): string;
export function buildSetTeamPinSql(teamId: string, hash: string): string;
