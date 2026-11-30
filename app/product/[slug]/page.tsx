import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import ProductDetailClient from './ProductDetailClient';
import JsonLd from '@/components/JsonLd';
import { getProducts, getProductBySlug } from '@/lib/products';
import { getCategoryBySlug } from '@/lib/categories';
import {
  buildProductBreadcrumbSchema,
  buildProductSchema,
  resolveSiteUrl,
} from '@/lib/structured-data';

interface ProductPageProps {
  params: Promise<{
    slug: string;
  }>;
}

export async function generateStaticParams() {
  const products = getProducts();
  const paramsSet = new Set<string>();
  products.forEach((product) => {
    if (product.slug) paramsSet.add(product.slug);
    if (product.id) paramsSet.add(product.id);
    if (product.product_id) paramsSet.add(product.product_id);
    if (Array.isArray((product as any).legacy_slugs)) {
      (product as any).legacy_slugs.forEach((s: string) => s && paramsSet.add(s));
    }
  });
  return Array.from(paramsSet).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product) {
    return { title: 'Product Not Found' };
  }

  const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '') ?? 'https://www.ktrcycleworld.com';

  // Use structured SEO fields; fall back to legacy / raw fields
  const seo     = (product as any).seo;
  const ogData  = (product as any).og;
  const twData  = (product as any).twitter;

  const title       = seo?.title || (product as any).seo_title || `${product.name} | KTR Cycle World`;
  const description = seo?.description || (product as any).seo_description || product.short_description || product.description || `Buy ${product.name} at KTR Cycle World, Tirunelveli.`;
  const keywords    = seo?.keywords ?? [product.name, product.brand, product.category_name, 'KTR Cycle World', `cycles in Tirunelveli`].filter(Boolean);
  const canonical   = `${BASE_URL}/product/${product.slug || product.id}`;

  const rawImage =
    ogData?.image ||
    (Array.isArray(product.images) && product.images[0]) ||
    (product as any).images_list?.[0] ||
    product.image ||
    '';
  const imageUrl = rawImage.startsWith('http')
    ? rawImage
    : rawImage
    ? `${BASE_URL}${rawImage.startsWith('/') ? rawImage : `/${rawImage}`}`
    : `${BASE_URL}/assets/generated_images/ktr_cycle_logo.jpg`;

  const ogTitle = ogData?.title || title;
  const ogDesc  = ogData?.description || description;
  const ogUrl   = canonical;

  const twTitle = twData?.title || ogTitle;
  const twDesc  = twData?.description || ogDesc;
  const twImg   = twData?.image ? (twData.image.startsWith('http') ? twData.image : `${BASE_URL}${twData.image.startsWith('/') ? twData.image : `/${twData.image}`}`) : imageUrl;

  return {
    title,
    description,
    keywords,
    robots: seo?.robots ?? 'index,follow',
    alternates: {
      canonical,
    },
    openGraph: {
      title: ogTitle,
      description: ogDesc,
      url: ogUrl,
      siteName: ogData?.site_name ?? 'KTR Cycle World',
      images: [
        {
          url: imageUrl,
          width: 800,
          height: 600,
          alt: `${product.name} at KTR Cycle World Tirunelveli`,
        },
      ],
      type: 'website',
    },
    twitter: {
      card: twData?.card ?? 'summary_large_image',
      title: twTitle,
      description: twDesc,
      images: [twImg],
    },
  };
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = getProductBySlug(slug);

  if (!product) {
    notFound();
  }

  const baseUrl = resolveSiteUrl();
  const category = getCategoryBySlug(product.category_id || product.category || '');
  const productSchema = buildProductSchema(product, baseUrl);
  const breadcrumbSchema = buildProductBreadcrumbSchema(product, category?.slug, baseUrl);

  return (
    <>
      <JsonLd data={productSchema} />
      <JsonLd data={breadcrumbSchema} />
      <ProductDetailClient product={product} />
    </>
  );
}
