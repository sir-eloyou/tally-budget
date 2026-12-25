const PUBLIC_SITE_ORIGIN = "https://protect-church-funds.vercel.app";

function stripTrailingSlash(value: string): string {
  return value.replace(/\/+$/, "");
}

function asHttpUrl(value: string): string {
  const trimmed = stripTrailingSlash(value.trim());
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function isLoopbackHost(host: string): boolean {
  const hostname = host.toLowerCase().split(":")[0];
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "[::1]" ||
    hostname === "0.0.0.0"
  );
}

/**
 * Absolute origin used in emailed links (confirmation and password reset).
 * Production and local development both default to the public deployment so
 * links never point at localhost. Set NEXT_PUBLIC_SITE_URL to override.
 */
export function siteOrigin(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return stripTrailingSlash(asHttpUrl(configured));

  if (process.env.VERCEL) {
    if (process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL) {
      return asHttpUrl(process.env.VERCEL_URL);
    }
    const productionUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
    if (productionUrl) return asHttpUrl(productionUrl);
    if (process.env.VERCEL_ENV === "production") return PUBLIC_SITE_ORIGIN;
  }

  const forwardedHost = request.headers.get("x-forwarded-host");
  const host = forwardedHost || request.headers.get("host");
  if (host) {
    if (isLoopbackHost(host)) return PUBLIC_SITE_ORIGIN;
    const forwardedProto = request.headers.get("x-forwarded-proto");
    const proto = forwardedProto?.split(",")[0].trim() || "https";
    return `${proto}://${host}`;
  }

  const origin = new URL(request.url).origin;
  return isLoopbackHost(new URL(origin).host) ? PUBLIC_SITE_ORIGIN : origin;
}
