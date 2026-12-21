/**
 * Origin of the site as the browser addressed it (Host header), so requests from
 * the site itself are accepted whatever its address is. `request.url` is not
 * enough: with `next dev --hostname 0.0.0.0` it says http://0.0.0.0:3000.
 * Browsers do not let other sites change Host, so theirs are still refused.
 */
export function ownOrigins(request?: Request): string[] {
  const host = request?.headers.get('host');
  if (!host) return [];
  return [`${process.env.NODE_ENV === 'production' ? 'https' : 'http'}://${host}`];
}
