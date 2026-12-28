import { parseGoogleMapsInput } from '@taskro/maps/google-links';

/** Restore only validated Google links from persisted address snapshots. */
export function googlePointMetadata(snapshot: Record<string, unknown> | null | undefined) {
  const link = typeof snapshot?.google_maps_url === 'string' ? parseGoogleMapsInput(snapshot.google_maps_url) : null;
  const embed = typeof snapshot?.google_maps_embed_url === 'string' ? parseGoogleMapsInput(snapshot.google_maps_embed_url) : null;
  return {
    ...(link ? { googleMapsUrl: link.url } : {}),
    ...(embed?.embedUrl ? { googleMapsEmbedUrl: embed.embedUrl } : {}),
  };
}
