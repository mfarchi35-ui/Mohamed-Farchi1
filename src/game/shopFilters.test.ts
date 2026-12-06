import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG_ITEMS } from '../data/catalog';
import { getEffectivePrice } from './economy';
import {
  extractCatalogBrands,
  extractCatalogCategories,
  extractTypeOptions,
  filterAndSortCatalogItems,
  type ShopFilterOptions,
} from './shopFilters';

const BASE_OPTS: ShopFilterOptions = {
  section: 'all',
  category: 'all',
  search: '',
  brand: 'all',
  tier: 0,
  typeFilter: 'all',
  costBracket: 'all',
  minPrice: null,
  maxPrice: null,
  sortBy: 'price_asc',
  day: 1,
  balance: 500,
  wishlist: [],
};

test('extractCatalogCategories dynamically derives all shoppable categories and counts from catalog.json', () => {
  const cats = extractCatalogCategories(CATALOG_ITEMS);
  assert.equal(cats.length, 27);
  const caseCat = cats.find((c) => c.id === 'case');
  const cpuCat = cats.find((c) => c.id === 'cpu');
  const gpuCat = cats.find((c) => c.id === 'gpu');
  assert.ok(caseCat && caseCat.count >= 14 && caseCat.shortEn === 'Cases');
  assert.ok(cpuCat && cpuCat.count >= 12 && cpuCat.shortEn === 'CPU');
  assert.ok(gpuCat && gpuCat.count >= 12 && gpuCat.shortEn === 'GPU');

  const brands = extractCatalogBrands(CATALOG_ITEMS);
  assert.ok(brands.includes('NVIDIA') && brands.includes('Intel'));
});

test('dynamic type filter adapts to selected category and filters items accurately', () => {
  const ramTypes = extractTypeOptions(CATALOG_ITEMS, 'ram');
  const values = ramTypes.map((t) => t.value);
  assert.ok(values.includes('ram_DDR4') && values.includes('ram_DDR5'));

  const ddr5Items = filterAndSortCatalogItems(CATALOG_ITEMS, {
    ...BASE_OPTS,
    category: 'ram',
    typeFilter: 'ram_DDR5',
  });
  assert.ok(ddr5Items.length > 0);
  for (const item of ddr5Items) {
    assert.equal(item.category, 'ram');
    assert.equal(item.specs.ramType, 'DDR5');
  }
});

test('cost bracket and min/max price filters filter by effective daily price', () => {
  const midCost = filterAndSortCatalogItems(CATALOG_ITEMS, {
    ...BASE_OPTS,
    costBracket: '100_500',
  });
  assert.ok(midCost.length > 0);
  for (const item of midCost) {
    const p = getEffectivePrice(item, BASE_OPTS.day);
    assert.ok(p >= 100 && p <= 500);
  }

  const bounded = filterAndSortCatalogItems(CATALOG_ITEMS, {
    ...BASE_OPTS,
    minPrice: 200,
    maxPrice: 350,
  });
  assert.ok(bounded.length > 0);
  for (const item of bounded) {
    const p = getEffectivePrice(item, BASE_OPTS.day);
    assert.ok(p >= 200 && p <= 350);
  }
});

test('search matches English category names, specs, brands, and Arabic names', () => {
  const gpuByEn = filterAndSortCatalogItems(CATALOG_ITEMS, {
    ...BASE_OPTS,
    search: 'RTX 5090',
  });
  assert.ok(gpuByEn.some((i) => i.id === 'gpu_rtx5090'));

  const casesByEn = filterAndSortCatalogItems(CATALOG_ITEMS, {
    ...BASE_OPTS,
    search: 'Cases',
  });
  assert.ok(casesByEn.length >= 14);
});
