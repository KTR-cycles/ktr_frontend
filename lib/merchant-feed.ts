import { getProducts } from '@/lib/products';
import {
  getNormalizedProductImages,
  resolveSiteUrl,
} from '@/lib/structured-data';
import type { Product } from '@/types';

const GOOGLE_BICYCLES_CATEGORY =
  'Sporting Goods > Outdoor Recreation > Cycling > Bicycles';

export interface MerchantFeedItem {
  id: string;
  title: string;
  description: string;
  link: string;
  image_link: string;
  additional_image_links: string[];
  availability: 'in_stock' | 'out_of_stock';
  price: string;
  sale_price?: string;
  brand: string;
  condition: 'new';
  google_product_category: string;
  product_type: string;
  identifier_exists: 'yes' | 'no';
  mpn?: string;
  age_group: 'kids' | 'adult';
  gender: 'female' | 'unisex';
  size?: string;
  color?: string;
  custom_label_0: string;
}

function stripInvalidXmlChars(value: string): string {
  // Remove XML 1.0 disallowed control characters while keeping tab, LF, CR
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '');
}

function escapeXml(value: string): string {
  return stripInvalidXmlChars(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeCsvCell(value: string): string {
  const cleaned = value.replace(/\r?\n/g, ' ').trim();
  if (/[",]/.test(cleaned)) {
    return `"${cleaned.replace(/"/g, '""')}"`;
  }
  return cleaned;
}

function formatInrPrice(amount: number): string {
  return `${amount.toFixed(2)} INR`;
}

function mapAgeGroup(product: Product): 'kids' | 'adult' {
  const raw = `${product.age_group || ''} ${product.category_name || ''}`.toLowerCase();
  if (
    raw.includes('kid') ||
    raw.includes('2-5') ||
    raw.includes('4-7') ||
    raw.includes('5-8') ||
    raw.includes('8-12') ||
    raw.includes('5-12') ||
    raw.includes('10-14') ||
    raw.includes('12-15')
  ) {
    return 'kids';
  }
  return 'adult';
}

function mapGender(product: Product): 'female' | 'unisex' {
  const category = `${product.category_name || ''} ${product.name || ''}`.toLowerCase();
  if (
    product.category_id === 'cat_004' ||
    category.includes('girl') ||
    category.includes('lady') ||
    category.includes('women')
  ) {
    return 'female';
  }
  return 'unisex';
}

function truncateText(text: string, maxLength: number): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, maxLength - 1).trimEnd()}…`;
}

export function buildMerchantFeedItems(baseUrl = resolveSiteUrl()): MerchantFeedItem[] {
  const products = getProducts();
  const items: MerchantFeedItem[] = [];

  for (const product of products) {
    const id = (product.product_id || product.id || '').trim();
    const title = truncateText(product.name || '', 150);
    const sellingPrice = Number(
      product.discounted_price || product.original_price || product.currentPrice || 0
    );
    const originalPrice = Number(product.original_price || 0);

    if (!id || !title || sellingPrice <= 0) {
      continue;
    }

    const slug = product.slug || id;
    const link = `${baseUrl}/product/${slug}`;
    const images = getNormalizedProductImages(product, baseUrl);
    const [imageLink, ...restImages] = images;

    const rawDescription =
      product.long_description?.trim() ||
      product.short_description?.trim() ||
      product.description?.trim() ||
      title;
    const description = truncateText(rawDescription, 5000);

    const inStock =
      sellingPrice > 0 && (product.stock as unknown) !== false && product.stock !== 0;

    const hasSale = originalPrice > sellingPrice;
    const price = formatInrPrice(hasSale ? originalPrice : sellingPrice);
    const salePrice = hasSale ? formatInrPrice(sellingPrice) : undefined;

    const mpn = (product as unknown as { mpn?: string }).mpn?.trim();
    const size =
      product.cycle_size?.trim() ||
      product.frame_size?.trim() ||
      product.tire_size?.trim() ||
      undefined;
    const color = product.color?.trim() || undefined;

    items.push({
      id: id.slice(0, 50),
      title,
      description,
      link,
      image_link: imageLink,
      additional_image_links: restImages.slice(0, 10),
      availability: inStock ? 'in_stock' : 'out_of_stock',
      price,
      ...(salePrice ? { sale_price: salePrice } : {}),
      brand: (product.brand?.trim() || 'KTR').slice(0, 70),
      condition: 'new',
      google_product_category: GOOGLE_BICYCLES_CATEGORY,
      product_type: product.category_name?.trim() || 'Bicycle',
      identifier_exists: mpn ? 'yes' : 'no',
      ...(mpn ? { mpn } : {}),
      age_group: mapAgeGroup(product),
      gender: mapGender(product),
      ...(size ? { size } : {}),
      ...(color ? { color } : {}),
      custom_label_0: product.featured ? 'Featured' : 'Standard',
    });
  }

  return items;
}

export function buildMerchantXmlFeed(baseUrl = resolveSiteUrl()): string {
  const items = buildMerchantFeedItems(baseUrl);
  const generatedAt = new Date().toUTCString();

  const itemsXml = items
    .map((item) => {
      const lines = [
        `      <g:id>${escapeXml(item.id)}</g:id>`,
        `      <g:title>${escapeXml(item.title)}</g:title>`,
        `      <g:description>${escapeXml(item.description)}</g:description>`,
        `      <g:link>${escapeXml(item.link)}</g:link>`,
        `      <g:image_link>${escapeXml(item.image_link)}</g:image_link>`,
        ...item.additional_image_links.map(
          (img) => `      <g:additional_image_link>${escapeXml(img)}</g:additional_image_link>`
        ),
        `      <g:availability>${item.availability}</g:availability>`,
        `      <g:price>${escapeXml(item.price)}</g:price>`,
        ...(item.sale_price
          ? [`      <g:sale_price>${escapeXml(item.sale_price)}</g:sale_price>`]
          : []),
        `      <g:brand>${escapeXml(item.brand)}</g:brand>`,
        `      <g:condition>${item.condition}</g:condition>`,
        `      <g:google_product_category>${escapeXml(item.google_product_category)}</g:google_product_category>`,
        `      <g:product_type>${escapeXml(item.product_type)}</g:product_type>`,
        `      <g:identifier_exists>${item.identifier_exists}</g:identifier_exists>`,
        ...(item.mpn ? [`      <g:mpn>${escapeXml(item.mpn)}</g:mpn>`] : []),
        `      <g:age_group>${item.age_group}</g:age_group>`,
        `      <g:gender>${item.gender}</g:gender>`,
        ...(item.size ? [`      <g:size>${escapeXml(item.size)}</g:size>`] : []),
        ...(item.color ? [`      <g:color>${escapeXml(item.color)}</g:color>`] : []),
        `      <g:custom_label_0>${escapeXml(item.custom_label_0)}</g:custom_label_0>`,
      ];

      return `    <item>\n${lines.join('\n')}\n    </item>`;
    })
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    '  <channel>',
    '    <title>KTR Cycle World Product Feed</title>',
    `    <link>${escapeXml(baseUrl)}</link>`,
    '    <description>Official Google Merchant Center bicycle catalog feed for KTR Cycle World, Tirunelveli.</description>',
    `    <lastBuildDate>${escapeXml(generatedAt)}</lastBuildDate>`,
    itemsXml,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}

export function buildMerchantCsvFeed(baseUrl = resolveSiteUrl()): string {
  const items = buildMerchantFeedItems(baseUrl);
  const headers = [
    'id',
    'title',
    'description',
    'link',
    'image_link',
    'additional_image_link',
    'availability',
    'price',
    'sale_price',
    'brand',
    'condition',
    'google_product_category',
    'product_type',
    'identifier_exists',
    'mpn',
    'age_group',
    'gender',
    'size',
    'color',
    'custom_label_0',
  ];

  const rows = items.map((item) =>
    [
      item.id,
      item.title,
      item.description,
      item.link,
      item.image_link,
      item.additional_image_links.join(','),
      item.availability,
      item.price,
      item.sale_price || '',
      item.brand,
      item.condition,
      item.google_product_category,
      item.product_type,
      item.identifier_exists,
      item.mpn || '',
      item.age_group,
      item.gender,
      item.size || '',
      item.color || '',
      item.custom_label_0,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [headers.join(','), ...rows, ''].join('\n');
}
