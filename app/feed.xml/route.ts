import { buildMerchantXmlFeed } from '@/lib/merchant-feed';
import { resolveSiteUrl } from '@/lib/structured-data';

export const revalidate = 86400;

export async function GET() {
  const xml = buildMerchantXmlFeed(resolveSiteUrl());

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=3600',
    },
  });
}
