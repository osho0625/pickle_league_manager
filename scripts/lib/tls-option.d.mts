export function tlsOption(
  connectionString: string,
  env: Record<string, string | undefined>,
): false | { rejectUnauthorized: boolean };
