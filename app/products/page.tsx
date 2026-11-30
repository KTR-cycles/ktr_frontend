import type { Metadata } from 'next';
import ProductCatalogClient from './ProductCatalogClient';
import JsonLd from '@/components/JsonLd';
import { getProducts } from '@/lib/products';
import { buildCollectionSchema, resolveSiteUrl } from '@/lib/structured-data';

export const metadata: Metadata = {
  title: 'Full Bicycles Catalog | Mountain, Road & Kids Cycles Tirunelveli',
  description: 'Explore the complete cycle catalog at KTR Cycle World, Tirunelveli. Wide range of mountain bikes, road bikes, geared cycles, girls cycles & electric cycles at best prices in Vannarpettai & Palayankottai.',
  keywords: [
    'bicycle catalog Tirunelveli',
    'buy cycles Tirunelveli',
    'mountain bikes Vannarpettai',
    'kids cycle Palayankottai',
    'electric cycles South Tamil Nadu',
    'KTR Cycle World catalog',
  ],
  alternates: {
    canonical: 'https://www.ktrcycleworld.com/products',
  },
  openGraph: {
    title: 'Full Bicycles Catalog | KTR Cycle World Tirunelveli',
    description: 'Explore mountain, road, kids and electric cycles at KTR Cycle World, Tirunelveli.',
    url: 'https://www.ktrcycleworld.com/products',
    siteName: 'KTR Cycle World',
    type: 'website',
  },
};

export default function ProductsPage() {
  const baseUrl = resolveSiteUrl();
  const products = getProducts();

  const collectionSchema = buildCollectionSchema(
    {
      name: 'KTR Cycle World Bicycles Catalog',
      description:
        'Explore mountain bikes, geared cycles, kids cycles, girls cycles, and electric cycles at KTR Cycle World, Tirunelveli.',
      url: `${baseUrl}/products`,
      products,
    },
    baseUrl
  );

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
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
    ],
  };

  return (
    <>
      <JsonLd data={collectionSchema} />
      <JsonLd data={breadcrumbSchema} />
      <ProductCatalogClient />
    </>
  );
}
