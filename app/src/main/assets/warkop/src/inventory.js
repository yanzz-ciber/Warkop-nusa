// Sistem Manajemen Bahan Baku & Stok
// Mengelola bahan mentah (dibeli sendiri di Pasar Bahan) sekaligus ketersediaan produk sesuai resep.

import { RAW_INGREDIENTS } from './products.js';

export class InventoryManager {
  constructor(catalog, savedInventory = null) {
    this.catalog = catalog;
    this.ingredients = {};
    this.maxCapacityPerItem = savedInventory?.maxCapacityPerItem ?? 45;

    for (const ing of RAW_INGREDIENTS) {
      const savedQty = savedInventory?.ingredients?.[ing.id];
      this.ingredients[ing.id] = typeof savedQty === 'number' ? savedQty : ing.initialStock;
    }
  }

  getAllIngredients() {
    return RAW_INGREDIENTS.map((ing) => ({
      ...ing,
      stock: this.ingredients[ing.id] ?? 0,
    }));
  }

  getIngredientStock(ingId) {
    return this.ingredients[ingId] ?? 0;
  }

  addIngredientStock(ingId, qty) {
    if (!(ingId in this.ingredients)) return 0;
    const current = this.ingredients[ingId];
    const allowed = Math.max(0, Math.min(qty, this.maxCapacityPerItem - current));
    this.ingredients[ingId] = current + allowed;
    return allowed;
  }

  // Hitung berapa porsi produk yang bisa dibuat dari bahan baku saat ini
  getStock(productId) {
    const prod = this.catalog.get(productId);
    if (!prod || !prod.recipe?.length) return 0;
    let minPortions = Infinity;
    for (const ingId of prod.recipe) {
      minPortions = Math.min(minPortions, this.getIngredientStock(ingId));
    }
    return Number.isFinite(minPortions) ? minPortions : 0;
  }

  hasStock(productId, qty = 1) {
    return this.getStock(productId) >= qty;
  }

  consume(productId, qty = 1) {
    const prod = this.catalog.get(productId);
    if (!prod || !this.hasStock(productId, qty)) return false;
    for (const ingId of prod.recipe) {
      this.ingredients[ingId] -= qty;
    }
    return true;
  }

  setMaxCapacity(capacity) {
    this.maxCapacityPerItem = Math.max(45, capacity);
  }

  getAvailableProducts(filterFn = null) {
    return this.catalog.getAll().filter((p) => {
      if (this.getStock(p.id) <= 0) return false;
      return filterFn ? filterFn(p) : true;
    });
  }

  getLowIngredients(threshold = 5) {
    return this.getAllIngredients()
      .filter((ing) => ing.stock <= threshold)
      .sort((a, b) => a.stock - b.stock);
  }

  getOutOfStockCount() {
    return this.getAllIngredients().filter((ing) => ing.stock <= 0).length;
  }

  getTotalItemsInStock() {
    return Object.values(this.ingredients).reduce((acc, v) => acc + v, 0);
  }

  serialize() {
    return {
      ingredients: { ...this.ingredients },
      maxCapacityPerItem: this.maxCapacityPerItem,
    };
  }
}
