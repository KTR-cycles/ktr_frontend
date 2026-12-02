import { buildMerchantCsvFeed } from '@/lib/merchant-feed';
import { resolveSiteUrl } from '@/lib/structured-data';

export const revalidate = 86400;

export async function GET() {
  const csv = buildMerchantCsvFeed(resolveSiteUrl());

  return new Response(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'inline; filename="ktr-cycle-world-products.csv"',
      'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=3600',
    },
  });
}
