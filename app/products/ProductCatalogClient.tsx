"use client";

import { useState, useEffect, useMemo, useRef, Suspense } from "react";
import { motion } from "framer-motion";
import { useRouter, useSearchParams } from "next/navigation";
import ProductCard from "@/components/ProductCard";
import ProductFilters from "@/components/ProductFilters";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";
import { getProducts, getAgeGroups, getAgeGroupForProduct, getCycleSizes, getCycleSizeForProduct } from "@/lib/products";
import { getCategories } from "@/lib/categories";
import { trackFilterApply } from "@/lib/analytics";

function ProductCatalogContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const loadMoreRef = useRef<HTMLDivElement>(null);
  
  const categoryFromUrl = searchParams.get('category');
  const ageFromUrl = searchParams.get('age') || searchParams.get('age_group');
  const sizeFromUrl = searchParams.get('size') || searchParams.get('cycle_size');
  
  const products = useMemo(() => getProducts(), []);
  const categories = useMemo(() => getCategories(), []);

  const [selectedCategories, setSelectedCategories] = useState<string[]>(
    categoryFromUrl ? [categoryFromUrl] : []
  );
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [selectedAgeGroups, setSelectedAgeGroups] = useState<string[]>(
    ageFromUrl ? [ageFromUrl] : []
  );
  const [selectedSizes, setSelectedSizes] = useState<string[]>(
    sizeFromUrl ? [sizeFromUrl] : []
  );
  const [displayCount, setDisplayCount] = useState(12);
  const [searchQuery, setSearchQuery] = useState("");

  const brands = useMemo(() => {
    return Array.from(new Set(products.map((p) => p.brand).filter(Boolean))) as string[];
  }, [products]);

  const ageGroups = useMemo(() => {
    return getAgeGroups();
  }, []);

  const cycleSizes = useMemo(() => {
    return getCycleSizes();
  }, []);

  const minPrice = useMemo(() => {
    return products.length > 0 ? Math.min(...products.map((p) => p.discounted_price)) : 0;
  }, [products]);

  const maxPrice = useMemo(() => {
    return products.length > 0 ? Math.max(...products.map((p) => p.discounted_price)) : 100000;
  }, [products]);

  const [priceRange, setPriceRange] = useState<[number, number]>([minPrice, maxPrice]);

  useEffect(() => {
    setPriceRange([minPrice, maxPrice]);
  }, [minPrice, maxPrice]);

  useEffect(() => {
    if (categoryFromUrl) {
      setSelectedCategories([categoryFromUrl]);
    }
  }, [categoryFromUrl]);

  useEffect(() => {
    if (ageFromUrl) {
      setSelectedAgeGroups([ageFromUrl]);
    }
  }, [ageFromUrl]);

  useEffect(() => {
    if (sizeFromUrl) {
      setSelectedSizes([sizeFromUrl]);
    }
  }, [sizeFromUrl]);

  // Reset display count when filters or search change
  useEffect(() => {
    setDisplayCount(12);
  }, [selectedCategories, selectedBrands, selectedAgeGroups, selectedSizes, priceRange, searchQuery]);

  const categoryDetails = useMemo(() => {
    return categories.map((c) => ({ id: c.category_id, name: c.name }));
  }, [categories]);

  const filterOptions = {
    categories: categoryDetails,
    brands: brands,
    ageGroups: ageGroups,
    sizes: cycleSizes,
    priceRange: [minPrice, maxPrice] as [number, number],
  };

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const categoryMatch =
        selectedCategories.length === 0 ||
        selectedCategories.includes(product.category) ||
        selectedCategories.includes(product.category_id || '') ||
        selectedCategories.includes(product.category_name || '');

      const brandMatch =
        selectedBrands.length === 0 || selectedBrands.includes(product.brand || '');

      const productAgeGroup = getAgeGroupForProduct(product);
      const ageGroupMatch =
        selectedAgeGroups.length === 0 || selectedAgeGroups.includes(productAgeGroup);

      const productSize = getCycleSizeForProduct(product);
      const sizeMatch =
        selectedSizes.length === 0 || selectedSizes.includes(productSize);

      const priceMatch =
        product.discounted_price >= priceRange[0] &&
        product.discounted_price <= priceRange[1];

      const searchMatch =
        !searchQuery ||
        product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        product.brand.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (product.category_name &&
          product.category_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
        productAgeGroup.toLowerCase().includes(searchQuery.toLowerCase()) ||
        productSize.toLowerCase().includes(searchQuery.toLowerCase());

      return categoryMatch && brandMatch && ageGroupMatch && sizeMatch && priceMatch && searchMatch;
    });
  }, [products, selectedCategories, selectedBrands, selectedAgeGroups, selectedSizes, priceRange, searchQuery]);

  // Track catalog filter application analytics
  useEffect(() => {
    const timer = setTimeout(() => {
      trackFilterApply(
        {
          categories: selectedCategories,
          brands: selectedBrands,
          ageGroups: selectedAgeGroups,
          sizes: selectedSizes,
          priceRange,
          searchQuery,
        },
        filteredProducts.length
      );
    }, 600);

    return () => clearTimeout(timer);
  }, [selectedCategories, selectedBrands, selectedAgeGroups, selectedSizes, priceRange, searchQuery, filteredProducts.length]);

  // Automatic Infinite Scroll loading trigger
  useEffect(() => {
    if (displayCount >= filteredProducts.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setDisplayCount((prev) => Math.min(prev + 12, filteredProducts.length));
        }
      },
      { rootMargin: "250px" }
    );

    const currentRef = loadMoreRef.current;
    if (currentRef) {
      observer.observe(currentRef);
    }

    return () => {
      if (currentRef) {
        observer.unobserve(currentRef);
      }
    };
  }, [displayCount, filteredProducts.length]);

  const handleClearFilters = () => {
    setSelectedCategories([]);
    setSelectedBrands([]);
    setSelectedAgeGroups([]);
    setSelectedSizes([]);
    setPriceRange([minPrice, maxPrice]);
    setSearchQuery("");
  };

  return (
    <div className="py-8 sm:py-12 md:py-16 bg-background min-h-screen">
      <div className="max-w-7xl mx-auto px-4 md:px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mb-8"
        >
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-foreground mb-4">
            Our <span className="text-primary">Cycles</span> Catalog
          </h1>
          <p className="text-muted-foreground text-base sm:text-lg max-w-2xl mb-6">
            Browse through our wide collection of premium cycles in Tirunelveli, Vannarpettai & Palayankottai
          </p>

          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search cycles by name or brand..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 rounded-full"
            />
          </div>
        </motion.div>

        <div className="flex flex-col lg:flex-row gap-8 items-start">
          <ProductFilters
            options={filterOptions}
            selectedCategories={selectedCategories}
            selectedBrands={selectedBrands}
            selectedAgeGroups={selectedAgeGroups}
            selectedSizes={selectedSizes}
            priceRange={priceRange}
            onCategoryChange={setSelectedCategories}
            onBrandChange={setSelectedBrands}
            onAgeGroupChange={setSelectedAgeGroups}
            onSizeChange={setSelectedSizes}
            onPriceChange={setPriceRange}
            onClearAll={handleClearFilters}
          />

          <div className="flex-1 w-full">
            <div className="mb-6 flex justify-between items-center">
              <span className="text-sm text-muted-foreground">
                Showing {Math.min(filteredProducts.length, displayCount)} of {filteredProducts.length} cycles
              </span>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="text-center py-16 bg-accent/10 rounded-2xl border border-border">
                <h3 className="text-xl font-semibold mb-2">No cycles match your search filters</h3>
                <p className="text-muted-foreground mb-6">Try clearing some filters or changing your search phrase.</p>
                <Button onClick={handleClearFilters} variant="outline" className="rounded-full">
                  Reset All Filters
                </Button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-6 mb-8">
                  {filteredProducts.slice(0, displayCount).map((product) => (
                    <ProductCard
                      key={product.id}
                      id={product.id}
                      slug={product.slug}
                      name={product.name}
                      brand={product.brand}
                      images={product.image || product.images}
                      originalPrice={product.original_price}
                      discountedPrice={product.discounted_price}
                      categoryName={product.category_name}
                      ageGroup={getAgeGroupForProduct(product)}
                      onViewDetails={(target) => router.push(`/product/${target}`)}
                    />
                  ))}
                </div>

                {displayCount < filteredProducts.length && (
                  <div ref={loadMoreRef} className="py-8 flex items-center justify-center">
                    <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-accent/20 text-muted-foreground text-sm font-medium border border-border/40">
                      <span className="w-2 h-2 rounded-full bg-primary animate-ping" />
                      Loading more cycles...
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ProductCatalogClient() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background py-8">
          <div className="max-w-7xl mx-auto px-4 md:px-6">
            <div className="h-10 w-64 rounded-xl shimmer mb-4" />
            <div className="h-5 w-96 max-w-full rounded-lg shimmer mb-8" />
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="rounded-2xl border border-border/50 p-3 space-y-3 bg-card">
                  <div className="aspect-[4/3] w-full rounded-xl shimmer" />
                  <div className="h-4 w-3/4 rounded shimmer" />
                  <div className="h-5 w-1/2 rounded shimmer" />
                </div>
              ))}
            </div>
          </div>
        </div>
      }
    >
      <ProductCatalogContent />
    </Suspense>
  );
}
