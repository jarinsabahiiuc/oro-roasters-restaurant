export function publicAppUrl(configuredBase: string | undefined, fallbackUrl: string, path: string) {
  const base = configuredBase?.trim();
  if (!base) return fallbackUrl;
  return `${base.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}
