import { STORE_LOCATIONS } from '@/data/storeLocations';
import { getProductVariants } from '@/lib/products';
import type { Product } from '@/types';

const DEFAULT_SITE_URL = 'https://www.ktrcycleworld.com';
const DEFAULT_FALLBACK_IMAGE = '/assets/generated_images/ktr_cycle_logo.jpg';
const DEFAULT_PRICE_VALID_UNTIL = '2027-12-31';

export function resolveSiteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL).replace(/\/$/, '');
}

export function resolveAbsoluteUrl(pathOrUrl?: string | null, baseUrl = resolveSiteUrl()): string {
  if (!pathOrUrl) return `${baseUrl}${DEFAULT_FALLBACK_IMAGE}`;
  const trimmed = pathOrUrl.trim();
  if (!trimmed) return `${baseUrl}${DEFAULT_FALLBACK_IMAGE}`;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `${baseUrl}${trimmed.startsWith('/') ? trimmed : `/${trimmed}`}`;
}

/**
 * Serializes JSON-LD safely for inline <script type="application/ld+json"> tags
 * by escaping `<` characters per Next.js XSS mitigation guidance.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function getNormalizedProductImages(product: Product, baseUrl = resolveSiteUrl()): string[] {
  const candidates: string[] = [];

  if (Array.isArray(product.images)) {
    candidates.push(...product.images);
  } else if (typeof product.images === 'string' && (product.images as string).trim()) {
    candidates.push(
      ...(product.images as string)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    );
  }

  if (Array.isArray(product.images_list)) {
    candidates.push(...product.images_list);
  }

  if (product.image) {
    candidates.push(product.image);
  }

  const uniqueAbsolute = Array.from(
    new Set(
      candidates
        .filter((img) => Boolean(img && img.trim() && img.trim() !== '/images/placeholder.png'))
        .map((img) => resolveAbsoluteUrl(img, baseUrl))
    )
  );

  return uniqueAbsolute.length > 0 ? uniqueAbsolute : [resolveAbsoluteUrl(DEFAULT_FALLBACK_IMAGE, baseUrl)];
}

function parseSpecifications(specifications: Product['specifications']): { label: string; value: string }[] {
  if (Array.isArray(specifications)) {
    return specifications.filter(
      (s): s is { label: string; value: string } =>
        Boolean(s && typeof s.label === 'string' && s.label.trim() && s.value !== undefined && String(s.value).trim())
    );
  }

  if (typeof specifications === 'string' && specifications.trim()) {
    try {
      const parsed = JSON.parse(specifications);
      if (Array.isArray(parsed)) {
        return parseSpecifications(parsed);
      }
    } catch {
      return [{ label: 'Specification', value: specifications.trim() }];
    }
  }

  return [];
}

function buildAdditionalProperties(product: Product): Record<string, unknown>[] {
  const specs = parseSpecifications(product.specifications);
  const seen = new Set<string>();
  const properties: Record<string, unknown>[] = [];

  const pushProp = (name: string, value?: string | null) => {
    const cleanName = name.trim();
    const cleanValue = value ? String(value).trim() : '';
    if (!cleanName || !cleanValue) return;
    const key = cleanName.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    properties.push({
      '@type': 'PropertyValue',
      name: cleanName,
      value: cleanValue,
    });
  };

  for (const spec of specs) {
    pushProp(spec.label, spec.value);
  }

  pushProp('Cycle Size', product.cycle_size);
  pushProp('Frame Material', product.frame);
  pushProp('Frame Size', product.frame_size);
  pushProp('Tire Size', product.tire_size);
  pushProp('Gears / Speed', product.gears);
  pushProp('Brake System', product.brakes);
  pushProp('Target Age Group', product.age_group);

  return properties;
}

function buildSingleOffer(
  params: {
    url: string;
    price: number;
    originalPrice?: number;
    inStock: boolean;
    sku?: string;
    baseUrl: string;
  }
): Record<string, unknown> {
  const { url, price, originalPrice, inStock, sku, baseUrl } = params;

  const offer: Record<string, unknown> = {
    '@type': 'Offer',
    url,
    priceCurrency: 'INR',
    price,
    priceValidUntil: DEFAULT_PRICE_VALID_UNTIL,
    itemCondition: 'https://schema.org/NewCondition',
    availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    seller: {
      '@type': 'BicycleStore',
      '@id': `${baseUrl}/#bicyclestore`,
      name: 'KTR Cycle World',
      url: baseUrl,
    },
    availableAtOrFrom: STORE_LOCATIONS.map((loc) => ({
      '@type': 'BicycleStore',
      '@id': `${baseUrl}/#branch-${loc.id}`,
      name: loc.name,
    })),
    areaServed: [
      { '@type': 'City', name: 'Tirunelveli' },
      { '@type': 'City', name: 'Palayamkottai' },
      { '@type': 'City', name: 'Kayathar' },
      { '@type': 'City', name: 'Kalakkad' },
    ],
  };

  if (sku) {
    offer.sku = sku;
  }

  if (originalPrice && originalPrice > price) {
    offer.priceSpecification = [
      {
        '@type': 'UnitPriceSpecification',
        priceType: 'https://schema.org/SalePrice',
        price,
        priceCurrency: 'INR',
      },
      {
        '@type': 'UnitPriceSpecification',
        priceType: 'https://schema.org/ListPrice',
        price: originalPrice,
        priceCurrency: 'INR',
      },
    ];
  }

  return offer;
}

/**
 * Builds a Schema.org Product JSON-LD payload grounded in the product's actual catalog fields.
 */
export function buildProductSchema(product: Product, baseUrl = resolveSiteUrl()): Record<string, unknown> {
  const productSlug = product.slug || product.id || product.product_id;
  const productUrl = `${baseUrl}/product/${productSlug}`;
  const images = getNormalizedProductImages(product, baseUrl);
  const currentPrice = Number(product.discounted_price || product.original_price || product.currentPrice || 0);
  const originalPrice = Number(product.original_price || 0);
  const inStock = currentPrice > 0 && (product.stock as unknown) !== false && product.stock !== 0;

  const description =
    product.long_description?.trim() ||
    product.short_description?.trim() ||
    product.description?.trim() ||
    product.name;

  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${productUrl}#product`,
    name: product.name,
    url: productUrl,
    image: images,
    description,
    sku: product.product_id || product.id,
    brand: {
      '@type': 'Brand',
      name: product.brand?.trim() || 'KTR',
    },
  };

  if (product.category_name?.trim()) {
    schema.category = product.category_name.trim();
  }

  const mpn = (product as unknown as { mpn?: string }).mpn;
  if (mpn?.trim()) {
    schema.mpn = mpn.trim();
  }

  const size = product.cycle_size?.trim() || product.frame_size?.trim() || product.tire_size?.trim();
  if (size) {
    schema.size = size;
  }

  if (product.color?.trim()) {
    schema.color = product.color.trim();
  }

  if (product.weight?.trim()) {
    schema.weight = {
      '@type': 'QuantitativeValue',
      name: product.weight.trim(),
    };
  }

  if (product.age_group?.trim()) {
    schema.audience = {
      '@type': 'PeopleAudience',
      audienceType: product.age_group.trim(),
    };
  }

  const additionalProperty = buildAdditionalProperties(product);
  if (additionalProperty.length > 0) {
    schema.additionalProperty = additionalProperty;
  }

  const variants = getProductVariants(product);
  const pricedVariants = variants.filter(
    (v) => Number(v.discounted_price || v.original_price || 0) > 0
  );

  if (pricedVariants.length > 1) {
    const prices = pricedVariants.map((v) => Number(v.discounted_price || v.original_price || 0));
    const lowPrice = Math.min(...prices);
    const highPrice = Math.max(...prices);
    schema.offers = {
      '@type': 'AggregateOffer',
      url: productUrl,
      priceCurrency: 'INR',
      lowPrice,
      highPrice,
      offerCount: pricedVariants.length,
      offers: pricedVariants.map((v) => {
        const vPrice = Number(v.discounted_price || v.original_price || 0);
        const vOrig = Number(v.original_price || 0);
        const vInStock = vPrice > 0 && (v.stock as unknown) !== false && v.stock !== 0;
        const vSlug = v.slug || v.id || productSlug;
        return buildSingleOffer({
          url: `${baseUrl}/product/${vSlug}`,
          price: vPrice,
          originalPrice: vOrig,
          inStock: vInStock,
          sku: v.product_id || v.id,
          baseUrl,
        });
      }),
    };
  } else if (currentPrice > 0) {
    schema.offers = buildSingleOffer({
      url: productUrl,
      price: currentPrice,
      originalPrice,
      inStock,
      sku: product.product_id || product.id,
      baseUrl,
    });
  }

  if (
    typeof product.rating === 'number' &&
    product.rating > 0 &&
    typeof product.reviews === 'number' &&
    product.reviews > 0
  ) {
    schema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: product.rating,
      reviewCount: product.reviews,
      bestRating: 5,
      worstRating: 1,
    };
  }

  return schema;
}

/**
 * Builds BreadcrumbList JSON-LD matching Home > Products > [Category] > Product.
 */
export function buildProductBreadcrumbSchema(
  product: Product,
  categorySlug?: string,
  baseUrl = resolveSiteUrl()
): Record<string, unknown> {
  const productUrl = `${baseUrl}/product/${product.slug || product.id}`;
  const items: Record<string, unknown>[] = [
    {
      '@type': 'ListItem',
      position: 1,
      name: 'Home',
      item: baseUrl,
    },
    {
      '@type': 'ListItem',
      position: 2,
      name: 'Products',
      item: `${baseUrl}/products`,
    },
  ];

  if (product.category_name?.trim()) {
    const categoryPath = categorySlug
      ? `${baseUrl}/category/${categorySlug}`
      : `${baseUrl}/products?category=${encodeURIComponent(product.category_id || product.category || '')}`;
    items.push({
      '@type': 'ListItem',
      position: items.length + 1,
      name: product.category_name.trim(),
      item: categoryPath,
    });
  }

  items.push({
    '@type': 'ListItem',
    position: items.length + 1,
    name: product.name,
    item: productUrl,
  });

  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items,
  };
}

/**
 * Builds a CollectionPage + ItemList JSON-LD payload for category and catalog listing pages.
 */
export function buildCollectionSchema(
  options: {
    name: string;
    description: string;
    url: string;
    products: Product[];
  },
  baseUrl = resolveSiteUrl()
): Record<string, unknown> {
  const { name, description, url, products } = options;

  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name,
    description,
    url,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: products.length,
      itemListElement: products.map((product, index) => {
        const productUrl = `${baseUrl}/product/${product.slug || product.id}`;
        const primaryImage = getNormalizedProductImages(product, baseUrl)[0];
        return {
          '@type': 'ListItem',
          position: index + 1,
          url: productUrl,
          name: product.name,
          image: primaryImage,
        };
      }),
    },
  };
}
