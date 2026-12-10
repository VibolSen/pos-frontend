"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FiDownload, FiEdit2, FiEye, FiPlus, FiPrinter, FiTrash2 } from "react-icons/fi";
import { useToast } from "@/components/ToastProvider";
import {
  Button,
  DataTable,
  ImportExportBar,
  Input,
  Modal,
  MultiSelect,
  PageHeader,
  Select,
  TableToolbar,
  Textarea,
  type Column,
} from "@/components/ui";
import {
  createProduct,
  deleteProduct,
  getCategories,
  getProduct,
  getProducts,
  updateProduct,
} from "@/lib/api";
import { printBarcodeLabels } from "@/lib/print";
import { exportToExcel } from "@/lib/spreadsheet";
import type { Category, Product } from "@/lib/types";

export default function AdminProductsPage() {
  const pathname = usePathname();
  const { showToast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState("");
  const [categoryFilters, setCategoryFilters] = useState<string[]>([]);
  const [stockFilters, setStockFilters] = useState<string[]>([]);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);

  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [sellingPrice, setSellingPrice] = useState("");
  const [costPrice, setCostPrice] = useState("0");
  const [categoryId, setCategoryId] = useState("");
  const [description, setDescription] = useState("");
  const [initialStock, setInitialStock] = useState("100");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, catRes] = await Promise.all([
        getProducts({
          q: search || undefined,
        }),
        getCategories(),
      ]);
      setProducts(prodRes.data);
      setCategories(catRes.data);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to load products.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [search, showToast]);

  useEffect(() => {
    const t = setTimeout(loadData, 150);
    return () => clearTimeout(t);
  }, [loadData]);

  function openCreate() {
    setEditing(null);
    setName("");
    setSku("");
    setSellingPrice("");
    setCostPrice("0");
    setCategoryId("");
    setDescription("");
    setInitialStock("100");
    setModalOpen(true);
  }

  function openEdit(product: Product) {
    setEditing(product);
    setName(product.name);
    setSku(product.sku);
    setSellingPrice(String(product.price ?? product.selling_price ?? 0));
    setCostPrice(String(product.cost_price ?? 0));
    setCategoryId(product.category_id ? String(product.category_id) : "");
    setDescription(product.description ?? "");
    setModalOpen(true);
  }

  async function handleViewDetail(id: number) {
    try {
      const res = await getProduct(id);
      setDetailProduct(res.data);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to load product detail.",
        "error"
      );
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await updateProduct(editing.id, {
          name,
          selling_price: Number(sellingPrice),
          cost_price: Number(costPrice) || 0,
          category_id: categoryId ? Number(categoryId) : null,
          description: description || undefined,
        });
        showToast("Product updated.", "success");
      } else {
        await createProduct({
          name,
          sku,
          selling_price: Number(sellingPrice),
          cost_price: Number(costPrice) || 0,
          category_id: categoryId ? Number(categoryId) : null,
          description: description || undefined,
          initial_stock: Number(initialStock) || 0,
        });
        showToast("Product created.", "success");
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to save product.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    if (!confirm("Deactivate this product?")) return;
    try {
      await deleteProduct(id);
      showToast("Product deactivated.", "info");
      loadData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to delete product.",
        "error"
      );
    }
  }

  async function handleBulkDelete(selected: Product[], clear: () => void) {
    if (!confirm(`Deactivate ${selected.length} selected product(s)?`)) return;
    try {
      await Promise.all(selected.map((p) => deleteProduct(p.id)));
      showToast(`${selected.length} product(s) deactivated.`, "info");
      clear();
      loadData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to deactivate selected products.",
        "error"
      );
    }
  }

  const selectedCategoryNames = new Set(
    categories
      .filter((c) => categoryFilters.includes(String(c.id)))
      .map((c) => c.name)
  );

  const filteredProducts = products.filter((p) => {
    if (categoryFilters.length > 0) {
      const matchId = p.category_id != null && categoryFilters.includes(String(p.category_id));
      const matchName = p.category != null && selectedCategoryNames.has(p.category);
      if (!matchId && !matchName) return false;
    }
    if (stockFilters.length > 0) {
      const qty = Number(p.stock_on_hand ?? 0);
      const status = qty <= 0 ? "out_of_stock" : qty <= 10 ? "low_stock" : "in_stock";
      if (!stockFilters.includes(status)) return false;
    }
    return true;
  });

  const columns: Column<Product>[] = [
    { key: "id", header: "ID", sticky: "left", stickyWidth: 72, sortValue: (p) => p.id, render: (p) => <span className="font-mono text-xs text-zinc-500">#{p.id}</span> },
    { key: "name", header: "Product", sticky: "left", stickyWidth: 200, sortValue: (p) => p.name, render: (p) => <Link href={`${pathname}/${p.id}`} className="font-semibold text-zinc-900 hover:text-emerald-600 hover:underline dark:text-zinc-100 dark:hover:text-emerald-400">{p.name}</Link> },
    {
      key: "actions",
      header: "Actions",
      sticky: "left",
      stickyWidth: 140,
      render: (p) => (
        <div className="inline-flex gap-1.5">
          <Link href={`${pathname}/${p.id}`} aria-label={`View ${p.name}`} title="View Details">
            <Button variant="secondary" size="sm">
              <FiEye className="h-3.5 w-3.5" />
            </Button>
          </Link>
          <Button variant="secondary" size="sm" onClick={() => openEdit(p)} aria-label={`Edit ${p.name}`} title="Edit">
            <FiEdit2 className="h-3.5 w-3.5" />
          </Button>
          <Button variant="danger" size="sm" onClick={() => handleDelete(p.id)} aria-label={`Deactivate ${p.name}`} title="Deactivate">
            <FiTrash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
    { key: "sku", header: "SKU", sortValue: (p) => p.sku, render: (p) => <span className="font-mono text-xs text-zinc-500">{p.sku}</span> },
    { key: "barcode", header: "Barcode", sortValue: (p) => p.barcode ?? "", render: (p) => <span className="font-mono text-xs text-zinc-500">{p.barcode ?? "—"}</span> },
    { key: "category", header: "Category", sortValue: (p) => p.category ?? "", render: (p) => <span className="text-zinc-500">{p.category ?? "—"}</span> },
    { key: "cost", header: "Cost", align: "right", sortValue: (p) => Number(p.cost_price), render: (p) => <span className="font-mono">${Number(p.cost_price).toFixed(2)}</span> },
    { key: "price", header: "Price", align: "right", sortValue: (p) => Number(p.price), render: (p) => <span className="font-mono font-semibold">${Number(p.price).toFixed(2)}</span> },
    { key: "stock", header: "Stock", align: "right", sortValue: (p) => Number(p.stock_on_hand ?? 0), render: (p) => <span className="font-mono">{Number(p.stock_on_hand ?? 0)}</span> },
    { key: "reorder", header: "Min Reorder", align: "right", sortValue: (p) => p.min_reorder_point ?? 0, render: (p) => <span className="font-mono text-xs text-zinc-500">{p.min_reorder_point ?? "—"}</span> },
    { key: "expiry", header: "Expiry Date", sortValue: (p) => p.expiry_date ?? "", render: (p) => <span className="font-mono text-xs text-zinc-500">{p.expiry_date ?? "—"}</span> },
    { key: "description", header: "Description", render: (p) => <span className="inline-block max-w-[240px] truncate text-xs text-zinc-500">{p.description || "—"}</span> },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Products"
        subtitle="Manage retail catalog, pricing, and initial stock"
        actions={
          <>
            <ImportExportBar
              filename="products"
              importResource="products"
              templateHeaders={[
                "name",
                "sku",
                "barcode",
                "selling_price",
                "cost_price",
                "category_name",
                "initial_stock",
                "min_reorder_point",
                "description",
              ]}
              templateSample={{
                name: "Iced Mocha",
                sku: "BEV-MOC-01",
                barcode: "885000111999",
                selling_price: 3.5,
                cost_price: 1.6,
                category_name: "Beverages",
                initial_stock: 50,
                min_reorder_point: 10,
                description: "Espresso with chocolate & milk",
              }}
              exportRows={() =>
                products.map((p) => ({
                  id: p.id,
                  name: p.name,
                  sku: p.sku,
                  category: p.category ?? "",
                  cost_price: Number(p.cost_price),
                  selling_price: Number(p.price),
                  stock_on_hand: Number(p.stock_on_hand ?? 0),
                }))
              }
              onImported={loadData}
            />
            <Button onClick={openCreate}>
              <FiPlus className="h-4 w-4" />
              <span>Add Product</span>
            </Button>
          </>
        }
      />

      <TableToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by product name or SKU..."
        activeFilterCount={categoryFilters.length + stockFilters.length}
        onClearFilters={() => {
          setCategoryFilters([]);
          setStockFilters([]);
        }}
        filterContent={
          <>
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-zinc-500">Categories</span>
              <MultiSelect
                options={categories.map((c) => ({ value: String(c.id), label: c.name }))}
                value={categoryFilters}
                onChange={setCategoryFilters}
                placeholder="All Categories"
              />
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-zinc-500">Stock Status</span>
              <MultiSelect
                options={[
                  { value: "in_stock", label: "In Stock (>10)" },
                  { value: "low_stock", label: "Low Stock (1-10)" },
                  { value: "out_of_stock", label: "Out of Stock" },
                ]}
                value={stockFilters}
                onChange={setStockFilters}
                placeholder="All Stock"
              />
            </div>
          </>
        }
        sortOptions={columns
          .filter((c) => c.sortValue)
          .map((c) => ({ key: c.key, label: c.header }))}
        sortKey={sortKey}
        sortDir={sortDir}
        onSortChange={(k, d) => {
          setSortKey(k);
          setSortDir(d);
        }}
      />

      <DataTable
        columns={columns}
        data={filteredProducts}
        rowKey={(p) => p.id}
        loading={loading}
        emptyMessage="No products found."
        sortKey={sortKey}
        sortDir={sortDir}
        onSortChange={(k, d) => {
          setSortKey(k);
          setSortDir(d);
        }}
        selectable
        bulkActions={(selected, clear) => (
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                printBarcodeLabels(
                  selected.map((p) => ({
                    name: p.name,
                    sku: p.sku,
                    barcode: p.barcode,
                    price: Number(p.price),
                  }))
                )
              }
            >
              <FiPrinter className="h-3.5 w-3.5" />
              <span>Print Labels</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                exportToExcel(
                  "products_selected",
                  selected.map((p) => ({
                    id: p.id,
                    name: p.name,
                    sku: p.sku,
                    category: p.category ?? "",
                    cost_price: Number(p.cost_price),
                    selling_price: Number(p.price),
                    stock_on_hand: Number(p.stock_on_hand ?? 0),
                  }))
                );
                showToast(`Exported ${selected.length} selected row(s).`, "success");
              }}
            >
              <FiDownload className="h-3.5 w-3.5" />
              <span>Export</span>
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => handleBulkDelete(selected, clear)}
            >
              <FiTrash2 className="h-3.5 w-3.5" />
              <span>Deactivate</span>
            </Button>
          </>
        )}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit ${editing.name}` : "Add New Product"}>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="Name" required value={name} onChange={(e) => setName(e.target.value)} />
            <Input label="SKU" required disabled={Boolean(editing)} value={sku} onChange={(e) => setSku(e.target.value)} />
            <Input label="Selling Price ($)" type="number" step="0.01" min="0" required value={sellingPrice} onChange={(e) => setSellingPrice(e.target.value)} />
            <Input label="Cost Price ($)" type="number" step="0.01" min="0" value={costPrice} onChange={(e) => setCostPrice(e.target.value)} />
            <Select label="Category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">Uncategorized</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Select>
            {!editing && (
              <Input label="Initial Stock" type="number" min="0" value={initialStock} onChange={(e) => setInitialStock(e.target.value)} />
            )}
          </div>
          <Textarea label="Description" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save Product"}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(detailProduct)} onClose={() => setDetailProduct(null)} title={detailProduct?.name ?? "Product Detail"}>
        {detailProduct && (
          <div className="space-y-2 text-sm">
            <p><span className="text-zinc-500">SKU:</span> <code className="font-mono">{detailProduct.sku}</code></p>
            <p><span className="text-zinc-500">Category:</span> {detailProduct.category_name ?? "Uncategorized"}</p>
            <p><span className="text-zinc-500">Selling Price:</span> ${Number(detailProduct.selling_price ?? 0).toFixed(2)}</p>
            <p><span className="text-zinc-500">Cost Price:</span> ${Number(detailProduct.cost_price ?? 0).toFixed(2)}</p>
            <p><span className="text-zinc-500">Description:</span> {detailProduct.description ?? "—"}</p>
            <div className="flex justify-end pt-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  printBarcodeLabels([
                    {
                      name: detailProduct.name,
                      sku: detailProduct.sku,
                      barcode: detailProduct.barcode,
                      price: Number(detailProduct.selling_price ?? detailProduct.price ?? 0),
                    },
                  ])
                }
              >
                <FiPrinter className="h-3.5 w-3.5" />
                <span>Print Barcode Label</span>
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
