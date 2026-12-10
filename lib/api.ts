import type {
  ActiveShiftData,
  AuditLog,
  BiometricDevice,
  Brand,
  Category,
  CheckoutResponse,
  Customer,
  CustomerDetail,
  CustomerOrder,
  DashboardCharts,
  DashboardSummary,
  DashboardWidgets,
  Department,
  Employee,
  EmployeeDetail,
  EmvTransaction,
  Expense,
  ExpiredProduct,
  FinancialReport,
  FranchiseRoyaltyReport,
  GiftCard,
  GlJournalEntry,
  HeldCart,
  HeldCartItem,
  IntegrationSyncLog,
  InventoryBalance,
  InventoryMovement,
  KitchenOrder,
  KitchenOrderItem,
  OfflineSalePayload,
  Outlet,
  OutletDetail,
  OverrideRequest,
  Product,
  ProductBatch,
  ProductDetail,
  ProductModifier,
  ProductUnit,
  Promotion,
  PurchaseOrder,
  PurchaseOrderItem,
  ReasonCodeReport,
  RestaurantTable,
  RoleMatrix,
  SaleLine,
  SaleRecord,
  Shift,
  ShiftHistoryItem,
  ShiftZReport,
  StaffLeader,
  StockTransfer,
  StockTransferLine,
  Supplier,
  SupplierDetail,
  SystemSettings,
  TenantModules,
  User,
  UserDetail,
} from "./types";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ??
  "http://127.0.0.1:8000/api/v1";

const TOKEN_STORAGE_KEY = "pos_auth_token";

export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;

  constructor(
    message: string,
    status: number,
    errors?: Record<string, string[]>
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (token) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

let activeApiRequests = 0;

function notifyApiLoading() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("pos-api-loading", {
        detail: { activeCount: activeApiRequests },
      })
    );
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { token?: string | null } = {}
): Promise<T> {
  const { token, headers, ...rest } = options;
  const authToken = token !== undefined ? token : getStoredToken();

  activeApiRequests += 1;
  notifyApiLoading();

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        ...headers,
      },
    });

    const payload = await response.json().catch(() => null);

    if (!response.ok) {
      if (response.status === 401 && typeof window !== "undefined") {
        setStoredToken(null);
      }
      const message =
        payload?.message ?? `Request failed with status ${response.status}`;
      throw new ApiError(message, response.status, payload?.errors);
    }

    return payload as T;
  } finally {
    activeApiRequests = Math.max(0, activeApiRequests - 1);
    notifyApiLoading();
  }
}

// ---------- Auth & PIN ----------
export async function login(email: string, password: string) {
  const data = await apiFetch<{ status: string; user: User; token: string }>(
    "/auth/login",
    {
      method: "POST",
      token: null,
      body: JSON.stringify({ email, password }),
    }
  );
  setStoredToken(data.token);
  return data;
}

export async function getMe(token?: string) {
  return apiFetch<{ status: string; user: User }>("/me", { token });
}

export async function logout() {
  try {
    await apiFetch<{ status: string; message: string }>("/auth/logout", {
      method: "POST",
    });
  } finally {
    setStoredToken(null);
  }
}

export async function verifySupervisorPin(pin_code: string) {
  return apiFetch<{
    status: string;
    message: string;
    data: { user_id: number; user_name: string; role: string };
  }>("/auth/verify-pin", {
    method: "POST",
    body: JSON.stringify({ pin_code }),
  });
}

// ---------- Dashboard ----------
export async function getDashboardSummary(outletId = 1) {
  return apiFetch<{ status: string; data: DashboardSummary }>(
    `/admin/dashboard/summary?outlet_id=${outletId}`
  );
}

export async function getDashboardWidgets(outletId = 1) {
  return apiFetch<{ status: string; data: DashboardWidgets }>(
    `/admin/dashboard/widgets?outlet_id=${outletId}`
  );
}

export async function getDashboardCharts() {
  return apiFetch<{ status: string; data: DashboardCharts }>(
    "/admin/dashboard/charts"
  );
}

// ---------- Shifts & Cash Drawer ----------
export async function getActiveShift() {
  return apiFetch<{ status: string; data: ActiveShiftData | null }>(
    "/shifts/active"
  );
}

export async function openShift(payload: {
  opening_float: number;
  outlet_id?: number;
  register_id?: number;
}) {
  return apiFetch<{ status: string; message: string; data: Shift }>(
    "/shifts/open",
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export async function recordCashMovement(
  shiftId: number,
  payload: { type: "in" | "out"; amount: number; reason: string }
) {
  return apiFetch<{ status: string; message: string }>(
    `/shifts/${shiftId}/cash-movement`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export async function closeShift(
  shiftId: number,
  payload: { counted_cash: number; closing_note?: string }
) {
  return apiFetch<{
    status: string;
    message: string;
    data: {
      shift_id: number;
      expected_cash: number;
      counted_cash: number;
      cash_variance: number;
    };
  }>(`/shifts/${shiftId}/close`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// ---------- Held Carts ----------
export async function holdCart(payload: {
  items: HeldCartItem[];
  customer_name?: string;
  note?: string;
  outlet_id?: number;
}) {
  return apiFetch<{ status: string; message: string; data: HeldCart }>(
    "/carts/hold",
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export async function getHeldCarts(outletId = 1) {
  return apiFetch<{ status: string; data: HeldCart[] }>(
    `/carts/held?outlet_id=${outletId}`
  );
}

export async function resumeHeldCart(id: string, outletId = 1) {
  return apiFetch<{ status: string; message: string; data: HeldCart }>(
    `/carts/held/${encodeURIComponent(id)}/resume?outlet_id=${outletId}`,
    { method: "POST" }
  );
}

export async function discardHeldCart(id: string, outletId = 1) {
  return apiFetch<{ status: string; message: string }>(
    `/carts/held/${encodeURIComponent(id)}?outlet_id=${outletId}`,
    { method: "DELETE" }
  );
}

// ---------- Checkout / Sales ----------
export async function submitSale(payload: OfflineSalePayload) {
  return apiFetch<{
    status: string;
    message: string;
    data: CheckoutResponse;
  }>("/sales", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getSales(params?: {
  outlet_id?: number;
  status?: string;
  q?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.outlet_id) qs.set("outlet_id", String(params.outlet_id));
  if (params?.status) qs.set("status", params.status);
  if (params?.q) qs.set("q", params.q);
  const query = qs.toString();
  return apiFetch<{ status: string; data: SaleRecord[] }>(
    `/sales${query ? `?${query}` : ""}`
  );
}

export async function getSaleDetail(id: number) {
  return apiFetch<{
    status: string;
    data: { sale: SaleRecord; lines: SaleLine[] };
  }>(`/sales/${id}`);
}

export async function refundSale(
  id: number,
  payload: { reason: string; amount?: number }
) {
  return apiFetch<{ status: string; message: string }>(`/sales/${id}/refund`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function voidSale(id: number, payload: { reason: string }) {
  return apiFetch<{ status: string; message: string }>(`/sales/${id}/void`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getStockTransfers(outletId?: number) {
  return apiFetch<{ status: string; data: StockTransfer[] }>(
    `/inventory/transfers${outletId ? `?outlet_id=${outletId}` : ""}`
  );
}

export async function createStockTransfer(payload: {
  from_outlet_id: number;
  to_outlet_id: number;
  notes?: string;
  items: Array<{ product_id: number; quantity: number }>;
}) {
  return apiFetch<{
    status: string;
    message: string;
    data: { id: number; transfer_number: string };
  }>("/inventory/transfers", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function receiveStockTransfer(id: number) {
  return apiFetch<{ status: string; message: string }>(
    `/inventory/transfers/${id}/receive`,
    { method: "POST" }
  );
}

export async function getStockTransfer(id: number) {
  return apiFetch<{
    status: string;
    data: { transfer: StockTransfer; lines: StockTransferLine[] };
  }>(`/inventory/transfers/${id}`);
}

export async function updateStockTransfer(
  id: number,
  payload: { to_outlet_id?: number; notes?: string | null }
) {
  return apiFetch<{ status: string; message: string }>(
    `/inventory/transfers/${id}`,
    { method: "PUT", body: JSON.stringify(payload) }
  );
}

export async function deleteStockTransfer(id: number) {
  return apiFetch<{ status: string; message: string }>(
    `/inventory/transfers/${id}`,
    { method: "DELETE" }
  );
}

export async function importRows(
  resource:
    | "products"
    | "categories"
    | "brands"
    | "customers"
    | "suppliers"
    | "employees",
  rows: Record<string, unknown>[]
) {
  return apiFetch<{
    status: string;
    message: string;
    data: { created: number; updated: number; skipped: number };
  }>(`/import/${resource}`, {
    method: "POST",
    body: JSON.stringify({ rows }),
  });
}

// ---------- Products, Categories & Brands ----------
export async function getProducts(params?: {
  outlet_id?: number;
  category_id?: number | string;
  q?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.outlet_id) qs.set("outlet_id", String(params.outlet_id));
  if (params?.category_id) qs.set("category_id", String(params.category_id));
  if (params?.q) qs.set("q", params.q);
  const query = qs.toString();
  return apiFetch<{ status: string; data: Product[] }>(
    `/products${query ? `?${query}` : ""}`
  );
}

export async function getProduct(id: number) {
  return apiFetch<{ status: string; data: ProductDetail }>(`/products/${id}`);
}

export async function lookupBarcode(code: string) {
  return apiFetch<{ status: string; data: Product }>(
    `/barcodes/${encodeURIComponent(code)}`
  );
}

export async function createProduct(payload: {
  name: string;
  sku: string;
  selling_price: number;
  cost_price?: number;
  category_id?: number | null;
  description?: string;
  initial_stock?: number;
}) {
  return apiFetch<{ status: string; message: string; data: { id: number } }>(
    "/products",
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export async function updateProduct(
  id: number,
  payload: Partial<{
    name: string;
    selling_price: number;
    cost_price: number;
    category_id: number | null;
    description: string;
  }>
) {
  return apiFetch<{ status: string; message: string }>(`/products/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deleteProduct(id: number) {
  return apiFetch<{ status: string; message: string }>(`/products/${id}`, {
    method: "DELETE",
  });
}

export async function getCategories(q?: string) {
  return apiFetch<{ status: string; data: Category[] }>(
    `/categories${q ? `?q=${encodeURIComponent(q)}` : ""}`
  );
}

export async function createCategory(payload: {
  name: string;
  parent_id?: number | null;
}) {
  return apiFetch<{ status: string; message: string; data: { id: number } }>(
    "/categories",
    { method: "POST", body: JSON.stringify(payload) }
  );
}

export async function updateCategory(
  id: number,
  payload: { name: string; parent_id?: number | null }
) {
  return apiFetch<{ status: string; message: string }>(`/categories/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deleteCategory(id: number) {
  return apiFetch<{ status: string; message: string }>(`/categories/${id}`, {
    method: "DELETE",
  });
}

export async function getBrands(q?: string) {
  return apiFetch<{ status: string; data: Brand[] }>(
    `/brands${q ? `?q=${encodeURIComponent(q)}` : ""}`
  );
}

export async function createBrand(payload: {
  name: string;
  description?: string;
  logo?: string;
}) {
  return apiFetch<{ status: string; message: string; data: { id: number } }>(
    "/brands",
    { method: "POST", body: JSON.stringify(payload) }
  );
}

export async function updateBrand(
  id: number,
  payload: { name: string; description?: string; logo?: string }
) {
  return apiFetch<{ status: string; message: string }>(`/brands/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deleteBrand(id: number) {
  return apiFetch<{ status: string; message: string }>(`/brands/${id}`, {
    method: "DELETE",
  });
}

// ---------- Inventory ----------
export async function getInventoryBalances(params?: {
  outlet_id?: number;
  status?: string;
  q?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.outlet_id) qs.set("outlet_id", String(params.outlet_id));
  if (params?.status) qs.set("status", params.status);
  if (params?.q) qs.set("q", params.q);
  const query = qs.toString();
  return apiFetch<{ status: string; data: InventoryBalance[] }>(
    `/inventory/balances${query ? `?${query}` : ""}`
  );
}

export async function getInventoryMovements(params?: {
  outlet_id?: number;
  type?: string;
  q?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.outlet_id) qs.set("outlet_id", String(params.outlet_id));
  if (params?.type) qs.set("type", params.type);
  if (params?.q) qs.set("q", params.q);
  const query = qs.toString();
  return apiFetch<{ status: string; data: InventoryMovement[] }>(
    `/inventory/movements${query ? `?${query}` : ""}`
  );
}

export async function getExpiredInventory(params?: {
  outlet_id?: number;
  status?: string;
  q?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.outlet_id) qs.set("outlet_id", String(params.outlet_id));
  if (params?.status) qs.set("status", params.status);
  if (params?.q) qs.set("q", params.q);
  const query = qs.toString();
  return apiFetch<{ status: string; data: ExpiredProduct[] }>(
    `/inventory/expired${query ? `?${query}` : ""}`
  );
}

export async function receiveInventory(payload: {
  outlet_id: number;
  po_number?: string;
  supplier_name?: string;
  items: Array<{ product_id: number; unit_id?: number | null; quantity: number; unit_cost?: number }>;
}) {
  return apiFetch<{ status: string; message: string; po_number: string }>(
    "/inventory/receive",
    { method: "POST", body: JSON.stringify(payload) }
  );
}

export async function adjustInventory(payload: {
  outlet_id: number;
  product_id: number;
  quantity: number;
  type: "increment" | "decrement";
  reason: "spoilage" | "damaged" | "count_variance" | "found" | "other";
  notes?: string;
}) {
  return apiFetch<{ status: string; message: string }>("/inventory/adjust", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// ---------- Customers, Suppliers & Outlets ----------
export async function getCustomers(q?: string) {
  return apiFetch<{ status: string; data: Customer[] }>(
    `/customers${q ? `?q=${encodeURIComponent(q)}` : ""}`
  );
}

export async function getCustomerDetail(id: number) {
  return apiFetch<{ status: string; data: CustomerDetail }>(`/customers/${id}`);
}

export async function createCustomer(payload: {
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  marketing_consent?: boolean;
}) {
  return apiFetch<{ status: string; message: string; data: { id: number } }>(
    "/customers",
    { method: "POST", body: JSON.stringify(payload) }
  );
}

export async function updateCustomer(
  id: number,
  payload: {
    name: string;
    email?: string;
    phone?: string;
    address?: string;
    loyalty_points?: number;
    marketing_consent?: boolean;
  }
) {
  return apiFetch<{ status: string; message: string }>(`/customers/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deleteCustomer(id: number) {
  return apiFetch<{ status: string; message: string }>(`/customers/${id}`, {
    method: "DELETE",
  });
}

export async function getSuppliers(q?: string) {
  return apiFetch<{ status: string; data: Supplier[] }>(
    `/suppliers${q ? `?q=${encodeURIComponent(q)}` : ""}`
  );
}

export async function getSupplierDetail(id: number) {
  return apiFetch<{ status: string; data: SupplierDetail }>(`/suppliers/${id}`);
}

export async function createSupplier(payload: {
  name: string;
  contact_name?: string;
  email?: string;
  phone?: string;
  address?: string;
}) {
  return apiFetch<{ status: string; message: string; data: { id: number } }>(
    "/suppliers",
    { method: "POST", body: JSON.stringify(payload) }
  );
}

export async function updateSupplier(
  id: number,
  payload: {
    name: string;
    contact_name?: string;
    email?: string;
    phone?: string;
    address?: string;
  }
) {
  return apiFetch<{ status: string; message: string }>(`/suppliers/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deleteSupplier(id: number) {
  return apiFetch<{ status: string; message: string }>(`/suppliers/${id}`, {
    method: "DELETE",
  });
}

export async function getOutlets(q?: string) {
  return apiFetch<{ status: string; data: Outlet[] }>(
    `/outlets${q ? `?q=${encodeURIComponent(q)}` : ""}`
  );
}

export async function getOutletDetail(id: number) {
  return apiFetch<{ status: string; data: OutletDetail }>(`/outlets/${id}`);
}

export async function createOutlet(payload: {
  name: string;
  code: string;
  phone?: string;
  address?: string;
  receipt_header?: string;
  receipt_footer?: string;
}) {
  return apiFetch<{ status: string; message: string; data: { id: number } }>(
    "/outlets",
    { method: "POST", body: JSON.stringify(payload) }
  );
}

export async function updateOutlet(
  id: number,
  payload: {
    name: string;
    phone?: string;
    address?: string;
    receipt_header?: string;
    receipt_footer?: string;
  }
) {
  return apiFetch<{ status: string; message: string }>(`/outlets/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deleteOutlet(id: number) {
  return apiFetch<{ status: string; message: string }>(`/outlets/${id}`, {
    method: "DELETE",
  });
}

// ---------- HRM: Departments & Employees ----------
export async function getDepartments(q?: string) {
  return apiFetch<{ status: string; data: Department[] }>(
    `/departments${q ? `?q=${encodeURIComponent(q)}` : ""}`
  );
}

export async function createDepartment(payload: {
  name: string;
  code: string;
  description?: string;
}) {
  return apiFetch<{ status: string; message: string; data: { id: number } }>(
    "/departments",
    { method: "POST", body: JSON.stringify(payload) }
  );
}

export async function updateDepartment(
  id: number,
  payload: { name: string; description?: string }
) {
  return apiFetch<{ status: string; message: string }>(`/departments/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deleteDepartment(id: number) {
  return apiFetch<{ status: string; message: string }>(`/departments/${id}`, {
    method: "DELETE",
  });
}

export async function getEmployees(params?: {
  q?: string;
  department_id?: number | string;
}) {
  const qs = new URLSearchParams();
  if (params?.q) qs.set("q", params.q);
  if (params?.department_id)
    qs.set("department_id", String(params.department_id));
  const query = qs.toString();
  return apiFetch<{ status: string; data: Employee[] }>(
    `/employees${query ? `?${query}` : ""}`
  );
}

export async function getEmployeeDetail(id: number) {
  return apiFetch<{ status: string; data: EmployeeDetail }>(`/employees/${id}`);
}

export async function createEmployee(payload: {
  first_name: string;
  last_name: string;
  email?: string;
  phone?: string;
  department_id?: number | null;
  outlet_id?: number | null;
  user_id?: number | null;
  designation: string;
  employment_type: "Full-time" | "Part-time" | "Contract";
  hire_date?: string;
  salary?: number;
}) {
  return apiFetch<{ status: string; message: string; data: { id: number } }>(
    "/employees",
    { method: "POST", body: JSON.stringify(payload) }
  );
}

export async function updateEmployee(
  id: number,
  payload: {
    first_name: string;
    last_name: string;
    email?: string;
    phone?: string;
    department_id?: number | null;
    outlet_id?: number | null;
    user_id?: number | null;
    designation: string;
    employment_type: "Full-time" | "Part-time" | "Contract";
    hire_date?: string;
    salary?: number;
  }
) {
  return apiFetch<{ status: string; message: string }>(`/employees/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function postEmployeePayroll(payload: {
  payroll_month: string;
  expense_date?: string;
  employee_id?: number;
  outlet_id?: number;
}) {
  return apiFetch<{
    status: string;
    message: string;
    data: { posted: number; skipped: number; total_amount: number };
  }>("/employees/post-payroll", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function deleteEmployee(id: number) {
  return apiFetch<{ status: string; message: string }>(`/employees/${id}`, {
    method: "DELETE",
  });
}

// ---------- Users & RBAC ----------
export async function getUsers(params?: { role?: string; q?: string }) {
  const qs = new URLSearchParams();
  if (params?.role) qs.set("role", params.role);
  if (params?.q) qs.set("q", params.q);
  const query = qs.toString();
  return apiFetch<{ status: string; data: User[] }>(
    `/users${query ? `?${query}` : ""}`
  );
}

export async function getUserDetail(id: number) {
  return apiFetch<{ status: string; data: UserDetail }>(`/users/${id}`);
}

export async function getRolePermissions() {
  return apiFetch<{
    status: string;
    data: RoleMatrix;
    available_capabilities?: string[];
  }>("/roles/permissions");
}

export async function updateRolePermissions(
  roleKey: string,
  payload: { name?: string; capabilities: string[] }
) {
  return apiFetch<{
    status: string;
    message: string;
    data: RoleMatrix;
    available_capabilities?: string[];
  }>(`/roles/permissions/${roleKey}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function createRole(payload: {
  key: string;
  name: string;
  capabilities: string[];
}) {
  return apiFetch<{
    status: string;
    message: string;
    data: RoleMatrix;
    available_capabilities?: string[];
  }>("/roles", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function deleteRole(roleKey: string) {
  return apiFetch<{
    status: string;
    message: string;
    data: RoleMatrix;
    available_capabilities?: string[];
  }>(`/roles/${encodeURIComponent(roleKey)}`, {
    method: "DELETE",
  });
}

export async function createUser(payload: {
  name: string;
  email: string;
  password: string;
  role: string;
  outlet_id?: number | null;
  pin_code?: string;
}) {
  return apiFetch<{ status: string; message: string; data: { id: number } }>(
    "/users",
    { method: "POST", body: JSON.stringify(payload) }
  );
}

export async function updateUser(
  id: number,
  payload: Partial<{
    name: string;
    email: string;
    password: string;
    role: string;
    outlet_id: number | null;
    pin_code: string;
    is_active: boolean;
  }>
) {
  return apiFetch<{ status: string; message: string }>(`/users/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function resetUserPassword(id: number, new_password: string) {
  return apiFetch<{ status: string; message: string }>(
    `/users/${id}/reset-password`,
    { method: "POST", body: JSON.stringify({ new_password }) }
  );
}

export async function deleteUser(id: number) {
  return apiFetch<{ status: string; message: string }>(`/users/${id}`, {
    method: "DELETE",
  });
}

export async function getShifts(params?: {
  outlet_id?: number;
  status?: string;
  q?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.outlet_id) qs.set("outlet_id", String(params.outlet_id));
  if (params?.status) qs.set("status", params.status);
  if (params?.q) qs.set("q", params.q);
  const query = qs.toString();
  return apiFetch<{ status: string; data: ShiftHistoryItem[] }>(
    `/shifts${query ? `?${query}` : ""}`
  );
}

export async function getShiftZReport(id: number) {
  return apiFetch<{ status: string; data: ShiftZReport }>(
    `/shifts/${id}/z-report`
  );
}

export async function getPurchaseOrders(params?: {
  outlet_id?: number;
  status?: string;
  q?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.outlet_id) qs.set("outlet_id", String(params.outlet_id));
  if (params?.status) qs.set("status", params.status);
  if (params?.q) qs.set("q", params.q);
  const query = qs.toString();
  return apiFetch<{ status: string; data: PurchaseOrder[] }>(
    `/purchase-orders${query ? `?${query}` : ""}`
  );
}

export async function getPurchaseOrder(id: number) {
  return apiFetch<{
    status: string;
    data: { order: PurchaseOrder; items: PurchaseOrderItem[] };
  }>(`/purchase-orders/${id}`);
}

export async function createPurchaseOrder(payload: {
  outlet_id?: number;
  supplier_id: number;
  status?: "draft" | "ordered";
  expected_date?: string;
  notes?: string;
  items: Array<{ product_id: number; quantity: number; unit_cost: number }>;
}) {
  return apiFetch<{
    status: string;
    message: string;
    data: { id: number; po_number: string };
  }>("/purchase-orders", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function receivePurchaseOrder(
  id: number,
  items?: Array<{ id: number; receive_qty: number }>
) {
  return apiFetch<{ status: string; message: string }>(
    `/purchase-orders/${id}/receive`,
    {
      method: "POST",
      body: JSON.stringify(items ? { items } : {}),
    }
  );
}

export async function updatePurchaseOrder(
  id: number,
  payload: {
    outlet_id?: number;
    supplier_id: number;
    status?: "draft" | "ordered" | "cancelled";
    expected_date?: string | null;
    notes?: string | null;
    items: Array<{ product_id: number; quantity: number; unit_cost: number }>;
  }
) {
  return apiFetch<{ status: string; message: string }>(
    `/purchase-orders/${id}`,
    { method: "PUT", body: JSON.stringify(payload) }
  );
}

export async function updatePurchaseOrderStatus(
  id: number,
  status: "ordered" | "cancelled"
) {
  return apiFetch<{ status: string; message: string }>(
    `/purchase-orders/${id}/status`,
    { method: "POST", body: JSON.stringify({ status }) }
  );
}

export async function deletePurchaseOrder(id: number) {
  return apiFetch<{ status: string; message: string }>(
    `/purchase-orders/${id}`,
    { method: "DELETE" }
  );
}

export async function getFinancialReport(params?: {
  from?: string;
  to?: string;
  outlet_id?: number;
}) {
  const qs = new URLSearchParams();
  if (params?.from) qs.set("from", params.from);
  if (params?.to) qs.set("to", params.to);
  if (params?.outlet_id) qs.set("outlet_id", String(params.outlet_id));
  const query = qs.toString();
  return apiFetch<{ status: string; data: FinancialReport }>(
    `/reports/financial${query ? `?${query}` : ""}`
  );
}

export async function getPromotions(q?: string) {
  return apiFetch<{ status: string; data: Promotion[] }>(
    `/promotions${q ? `?q=${encodeURIComponent(q)}` : ""}`
  );
}

export async function createPromotion(payload: {
  name: string;
  code?: string | null;
  type: "percentage" | "fixed" | "bogo";
  scope?: "cart" | "product" | "category";
  target_ids?: number[];
  buy_qty?: number | null;
  get_qty?: number | null;
  reward_product_id?: number | null;
  value: number;
  min_spend?: number;
  is_active?: boolean;
  auto_apply?: boolean;
  event_name?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
}) {
  return apiFetch<{ status: string; message: string; data: Promotion }>(
    "/promotions",
    { method: "POST", body: JSON.stringify(payload) }
  );
}

export async function updatePromotion(
  id: number,
  payload: Partial<{
    name: string;
    code: string | null;
    type: "percentage" | "fixed" | "bogo";
    scope: "cart" | "product" | "category";
    target_ids: number[];
    buy_qty: number | null;
    get_qty: number | null;
    reward_product_id: number | null;
    value: number;
    min_spend: number;
    is_active: boolean;
    auto_apply: boolean;
    event_name: string | null;
    starts_at: string | null;
    ends_at: string | null;
  }>
) {
  return apiFetch<{ status: string; message: string; data: Promotion }>(
    `/promotions/${id}`,
    { method: "PUT", body: JSON.stringify(payload) }
  );
}

export async function deletePromotion(id: number) {
  return apiFetch<{ status: string; message: string }>(`/promotions/${id}`, {
    method: "DELETE",
  });
}

export async function validatePromoCode(
  code: string,
  subtotal: number,
  items?: Array<{ product_id: number; unit_id?: number | null; quantity: number }>
) {
  return apiFetch<{
    status: string;
    data: { promotion: Promotion; discount_amount: number };
  }>("/promotions/validate", {
    method: "POST",
    body: JSON.stringify({ code, subtotal, items }),
  });
}

export async function evaluatePromotions(payload: {
  items: Array<{ product_id: number; unit_id?: number | null; quantity: number }>;
  subtotal?: number;
  code?: string | null;
}) {
  return apiFetch<{
    status: string;
    data: import("./types").PromoEvaluation;
  }>("/promotions/evaluate", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getPosCustomers(q?: string) {
  return apiFetch<{ status: string; data: Customer[] }>(
    `/pos/customers${q ? `?q=${encodeURIComponent(q)}` : ""}`
  );
}

export async function getSettings() {
  return apiFetch<{ status: string; data: SystemSettings }>("/settings");
}

export async function updateSettings(payload: Partial<SystemSettings>) {
  return apiFetch<{ status: string; message: string; data: SystemSettings }>(
    "/settings",
    { method: "PUT", body: JSON.stringify(payload) }
  );
}

export async function updateMyProfile(payload: {
  name: string;
  email: string;
  new_password?: string;
}) {
  return apiFetch<{ status: string; message: string; data: User }>(
    "/me/profile",
    { method: "PUT", body: JSON.stringify(payload) }
  );
}

export async function getExpenses(params?: {
  outlet_id?: number;
  category?: string;
  q?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.outlet_id) qs.set("outlet_id", String(params.outlet_id));
  if (params?.category) qs.set("category", params.category);
  if (params?.q) qs.set("q", params.q);
  const query = qs.toString();
  return apiFetch<{ status: string; data: Expense[] }>(
    `/expenses${query ? `?${query}` : ""}`
  );
}

export async function createExpense(payload: {
  outlet_id?: number;
  category: string;
  title: string;
  amount: number;
  expense_date: string;
  notes?: string;
}) {
  return apiFetch<{ status: string; message: string; data: Expense }>(
    "/expenses",
    { method: "POST", body: JSON.stringify(payload) }
  );
}

export async function updateExpense(
  id: number,
  payload: Partial<{
    category: string;
    title: string;
    amount: number;
    expense_date: string;
    notes: string;
  }>
) {
  return apiFetch<{ status: string; message: string; data: Expense }>(
    `/expenses/${id}`,
    { method: "PUT", body: JSON.stringify(payload) }
  );
}

export async function deleteExpense(id: number) {
  return apiFetch<{ status: string; message: string }>(`/expenses/${id}`, {
    method: "DELETE",
  });
}

export async function getAuditLogs(params?: { action?: string; q?: string }) {
  const qs = new URLSearchParams();
  if (params?.action) qs.set("action", params.action);
  if (params?.q) qs.set("q", params.q);
  const query = qs.toString();
  return apiFetch<{ status: string; data: AuditLog[] }>(
    `/audit-logs${query ? `?${query}` : ""}`
  );
}

export async function getMyCustomerOrders() {
  return apiFetch<{ status: string; data: CustomerOrder[] }>("/customer/orders");
}

export async function placeCustomerOrder(payload: {
  outlet_id?: number;
  notes?: string;
  items: Array<{ product_id: number; quantity: number }>;
}) {
  return apiFetch<{ status: string; message: string; data: CustomerOrder }>(
    "/customer/orders",
    { method: "POST", body: JSON.stringify(payload) }
  );
}

export async function updateCustomerOrder(
  id: number,
  payload: { notes?: string | null; status?: "pending" | "cancelled" }
) {
  return apiFetch<{ status: string; message: string; data: CustomerOrder }>(
    `/customer/orders/${id}`,
    { method: "PUT", body: JSON.stringify(payload) }
  );
}

export async function deleteCustomerOrder(id: number) {
  return apiFetch<{ status: string; message: string }>(
    `/customer/orders/${id}`,
    { method: "DELETE" }
  );
}

// ---------- Fast Terminal PIN & Biometric Auth ----------
export async function pinLogin(pin_code: string, outlet_id?: number) {
  const data = await apiFetch<{ status: string; user: User; token: string }>(
    "/auth/pin-login",
    {
      method: "POST",
      token: null,
      body: JSON.stringify({ pin_code, outlet_id }),
    }
  );
  setStoredToken(data.token);
  return data;
}

export async function biometricLogin(credential_id: string) {
  const data = await apiFetch<{ status: string; user: User; token: string }>(
    "/auth/biometric-login",
    {
      method: "POST",
      token: null,
      body: JSON.stringify({ credential_id }),
    }
  );
  setStoredToken(data.token);
  return data;
}

export async function registerBiometric(payload: {
  credential_id: string;
  public_key: string;
  device_name?: string;
}) {
  return apiFetch<{ status: string; message: string }>(
    "/auth/biometrics/register",
    { method: "POST", body: JSON.stringify(payload) }
  );
}

export async function listBiometrics() {
  return apiFetch<{ status: string; data: BiometricDevice[] }>(
    "/auth/biometrics"
  );
}

export async function deleteBiometric(id: number) {
  return apiFetch<{ status: string; message: string }>(
    `/auth/biometrics/${id}`,
    { method: "DELETE" }
  );
}

// ---------- Product Batches / Lots / Serials ----------
export async function getProductBatches(params?: {
  outlet_id?: number;
  product_id?: number;
  q?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.outlet_id) qs.set("outlet_id", String(params.outlet_id));
  if (params?.product_id) qs.set("product_id", String(params.product_id));
  if (params?.q) qs.set("q", params.q);
  const query = qs.toString();
  return apiFetch<{ status: string; data: ProductBatch[] }>(
    `/inventory/batches${query ? `?${query}` : ""}`
  );
}

export async function createProductBatch(payload: {
  outlet_id?: number;
  product_id: number;
  batch_number: string;
  lot_number?: string;
  serial_number?: string;
  quantity: number;
  unit_cost?: number;
  manufactured_date?: string;
  expiry_date?: string;
  notes?: string;
}) {
  return apiFetch<{ status: string; message: string; data: ProductBatch }>(
    "/inventory/batches",
    { method: "POST", body: JSON.stringify(payload) }
  );
}

export async function updateProductBatch(
  id: number,
  payload: Partial<{
    outlet_id: number;
    batch_number: string;
    lot_number: string | null;
    serial_number: string | null;
    quantity: number;
    unit_cost: number;
    manufactured_date: string | null;
    expiry_date: string | null;
    status: "active" | "depleted" | "expired" | "recalled";
    notes: string | null;
  }>
) {
  return apiFetch<{ status: string; message: string; data: ProductBatch }>(
    `/inventory/batches/${id}`,
    { method: "PUT", body: JSON.stringify(payload) }
  );
}

export async function deleteProductBatch(id: number) {
  return apiFetch<{ status: string; message: string }>(
    `/inventory/batches/${id}`,
    { method: "DELETE" }
  );
}

// ---------- Dynamic Product Units / Packaging (UOM) ----------
export async function getProductUnits(params?: {
  product_id?: number;
  q?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.product_id) qs.set("product_id", String(params.product_id));
  if (params?.q) qs.set("q", params.q);
  const query = qs.toString();
  return apiFetch<{ status: string; data: ProductUnit[] }>(
    `/inventory/units${query ? `?${query}` : ""}`
  );
}

export async function createProductUnit(payload: {
  product_id: number;
  unit_name: string;
  conversion_factor: number;
  selling_price: number;
  cost_price?: number | null;
  barcode?: string | null;
  is_default?: boolean;
}) {
  return apiFetch<{ status: string; message: string; data: ProductUnit }>(
    "/inventory/units",
    { method: "POST", body: JSON.stringify(payload) }
  );
}

export async function updateProductUnit(
  id: number,
  payload: Partial<{
    unit_name: string;
    conversion_factor: number;
    selling_price: number;
    cost_price: number | null;
    barcode: string | null;
    is_default: boolean;
    is_active: boolean;
  }>
) {
  return apiFetch<{ status: string; message: string; data: ProductUnit }>(
    `/inventory/units/${id}`,
    { method: "PUT", body: JSON.stringify(payload) }
  );
}

export async function deleteProductUnit(id: number) {
  return apiFetch<{ status: string; message: string }>(
    `/inventory/units/${id}`,
    { method: "DELETE" }
  );
}

// ---------- Gift Cards ----------
export async function getGiftCards(q?: string) {
  return apiFetch<{ status: string; data: GiftCard[] }>(
    `/gift-cards${q ? `?q=${encodeURIComponent(q)}` : ""}`
  );
}

export async function lookupGiftCard(code: string) {
  return apiFetch<{
    status: string;
    data: { card: GiftCard; transactions: Array<Record<string, unknown>> };
  }>(`/gift-cards/code/${encodeURIComponent(code)}`);
}

export async function createGiftCard(payload: {
  code?: string;
  customer_id?: number | null;
  initial_balance: number;
  currency?: "USD" | "KHR";
  expires_at?: string;
}) {
  return apiFetch<{ status: string; message: string; data: GiftCard }>(
    "/gift-cards",
    { method: "POST", body: JSON.stringify(payload) }
  );
}

export async function updateGiftCard(
  id: number,
  payload: Partial<{
    customer_id: number | null;
    status: "active" | "inactive" | "disabled" | "expired" | "depleted";
    expires_at: string | null;
    currency: "USD" | "KHR";
  }>
) {
  return apiFetch<{ status: string; message: string; data: GiftCard }>(
    `/gift-cards/${id}`,
    { method: "PUT", body: JSON.stringify(payload) }
  );
}

export async function deleteGiftCard(id: number) {
  return apiFetch<{ status: string; message: string }>(`/gift-cards/${id}`, {
    method: "DELETE",
  });
}

export async function topupGiftCard(
  id: number,
  payload: { amount: number; notes?: string }
) {
  return apiFetch<{ status: string; message: string; data: GiftCard }>(
    `/gift-cards/${id}/topup`,
    { method: "POST", body: JSON.stringify(payload) }
  );
}

export async function redeemGiftCard(
  id: number,
  payload: { amount: number; sale_id?: number; notes?: string }
) {
  return apiFetch<{ status: string; message: string; data: GiftCard }>(
    `/gift-cards/${id}/redeem`,
    { method: "POST", body: JSON.stringify(payload) }
  );
}

// ---------- EMV Card Terminal ----------
export async function authorizeEmvPayment(payload: {
  outlet_id?: number;
  amount: number;
  currency?: "USD" | "KHR";
  entry_mode?: "chip" | "contactless" | "swipe";
  card_brand?: string;
  card_last4?: string;
  simulate_decline?: boolean;
}) {
  return apiFetch<{ status: string; message: string; data: EmvTransaction }>(
    "/payments/emv/authorize",
    { method: "POST", body: JSON.stringify(payload) }
  );
}

// ---------- Offline Delta Sync & Queue Reconciliation ----------
export async function syncInventoryDelta(outletId: number, since?: string) {
  const qs = new URLSearchParams({ outlet_id: String(outletId) });
  if (since) qs.set("since", since);
  return apiFetch<{
    status: string;
    data: {
      server_time: string;
      outlet_id: number;
      delta: boolean;
      products: Product[];
      categories: Category[];
      settings: SystemSettings;
    };
  }>(`/inventory/sync?${qs.toString()}`);
}

export async function syncOfflineSales(sales: OfflineSalePayload[]) {
  return apiFetch<{
    status: string;
    message: string;
    data: {
      synced: Array<{ idempotency_key: string; sale_id: number; receipt_number: string }>;
      duplicates: Array<{ idempotency_key: string; receipt_number: string }>;
      conflicts: Array<{ idempotency_key: string; reason: string }>;
    };
  }>("/sales/sync", {
    method: "POST",
    body: JSON.stringify({ sales }),
  });
}

// ---------- Digital Receipt Dispatch & ESC/POS Raw Print ----------
export async function dispatchDigitalReceipt(
  saleId: number,
  payload: { channel: "email" | "sms"; recipient: string }
) {
  return apiFetch<{ status: string; message: string }>(
    `/sales/${saleId}/dispatch-receipt`,
    { method: "POST", body: JSON.stringify(payload) }
  );
}

export async function printEscPosReceipt(
  saleId: number,
  payload?: { printer_host?: string; printer_port?: number; open_drawer?: boolean }
) {
  return apiFetch<{
    status: string;
    message: string;
    data: {
      receipt_number: string;
      bytes_length: number;
      escpos_base64: string;
    };
  }>(`/sales/${saleId}/print-escpos`, {
    method: "POST",
    body: JSON.stringify(payload ?? {}),
  });
}

// ---------- Gamified Staff Leaderboard ----------
export async function getStaffLeaderboard(params?: {
  from?: string;
  to?: string;
  outlet_id?: number;
}) {
  const qs = new URLSearchParams();
  if (params?.from) qs.set("from", params.from);
  if (params?.to) qs.set("to", params.to);
  if (params?.outlet_id) qs.set("outlet_id", String(params.outlet_id));
  const query = qs.toString();
  return apiFetch<{
    status: string;
    data: { range: { from: string; to: string }; leaders: StaffLeader[] };
  }>(`/reports/leaderboard${query ? `?${query}` : ""}`);
}

// ---------- Reason-Code Analytics (#38) ----------
export async function getReasonCodeReport(params?: {
  from?: string;
  to?: string;
  outlet_id?: number;
}) {
  const qs = new URLSearchParams();
  if (params?.from) qs.set("from", params.from);
  if (params?.to) qs.set("to", params.to);
  if (params?.outlet_id) qs.set("outlet_id", String(params.outlet_id));
  const query = qs.toString();
  return apiFetch<{ status: string; data: ReasonCodeReport }>(
    `/reports/reason-codes${query ? `?${query}` : ""}`
  );
}

// ---------- POS Terminal Tile Layout (#40) ----------
export async function getTileLayout() {
  return apiFetch<{ status: string; data: { product_ids: number[] } }>(
    "/pos/tile-layout"
  );
}

export async function saveTileLayout(productIds: number[]) {
  return apiFetch<{
    status: string;
    message: string;
    data: { product_ids: number[] };
  }>("/pos/tile-layout", {
    method: "PUT",
    body: JSON.stringify({ product_ids: productIds }),
  });
}

// ---------- Restaurant / F&B Tables, Modifiers & KDS (#36) ----------
export async function getRestaurantTables(params?: {
  outlet_id?: number;
  status?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.outlet_id) qs.set("outlet_id", String(params.outlet_id));
  if (params?.status) qs.set("status", params.status);
  const query = qs.toString();
  return apiFetch<{ status: string; data: RestaurantTable[] }>(
    `/restaurant/tables${query ? `?${query}` : ""}`
  );
}

export async function createRestaurantTable(payload: {
  name: string;
  zone?: string;
  seats?: number;
  outlet_id?: number;
  notes?: string;
}) {
  return apiFetch<{ status: string; message: string; data: RestaurantTable }>(
    "/restaurant/tables",
    { method: "POST", body: JSON.stringify(payload) }
  );
}

export async function updateRestaurantTable(
  id: number,
  payload: Partial<{
    name: string;
    zone: string;
    seats: number;
    status: "open" | "occupied" | "waiting_bill" | "cleaning";
    notes: string;
  }>
) {
  return apiFetch<{ status: string; message: string; data: RestaurantTable }>(
    `/restaurant/tables/${id}`,
    { method: "PUT", body: JSON.stringify(payload) }
  );
}

export async function deleteRestaurantTable(id: number) {
  return apiFetch<{ status: string; message: string }>(
    `/restaurant/tables/${id}`,
    { method: "DELETE" }
  );
}

export async function updateRestaurantTableStatus(
  id: number,
  status: "open" | "occupied" | "waiting_bill" | "cleaning"
) {
  return apiFetch<{ status: string; data: RestaurantTable }>(
    `/restaurant/tables/${id}/status`,
    { method: "PATCH", body: JSON.stringify({ status }) }
  );
}

export async function transferRestaurantTable(
  id: number,
  targetTableId: number
) {
  return apiFetch<{ status: string; message: string }>(
    `/restaurant/tables/${id}/transfer`,
    { method: "POST", body: JSON.stringify({ target_table_id: targetTableId }) }
  );
}

export async function getProductModifiers(productId?: number) {
  const qs = productId ? `?product_id=${productId}` : "";
  return apiFetch<{ status: string; data: ProductModifier[] }>(
    `/restaurant/modifiers${qs}`
  );
}

export async function createProductModifier(payload: {
  product_id?: number | null;
  group_name?: string;
  name: string;
  price_delta?: number;
  is_required?: boolean;
}) {
  return apiFetch<{ status: string; message: string; data: ProductModifier }>(
    "/restaurant/modifiers",
    { method: "POST", body: JSON.stringify(payload) }
  );
}

export async function deleteProductModifier(id: number) {
  return apiFetch<{ status: string; message: string }>(
    `/restaurant/modifiers/${id}`,
    { method: "DELETE" }
  );
}

export async function getKitchenOrders(params?: {
  outlet_id?: number;
  status?: string;
  station?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.outlet_id) qs.set("outlet_id", String(params.outlet_id));
  if (params?.status) qs.set("status", params.status);
  if (params?.station) qs.set("station", params.station);
  const query = qs.toString();
  return apiFetch<{ status: string; data: KitchenOrder[] }>(
    `/kds/orders${query ? `?${query}` : ""}`
  );
}

export async function fireKitchenOrder(payload: {
  outlet_id?: number;
  sale_id?: number;
  table_id?: number | null;
  order_type?: "dine_in" | "takeaway" | "delivery";
  station?: string;
  notes?: string;
  items: KitchenOrderItem[];
}) {
  return apiFetch<{ status: string; message: string; data: KitchenOrder }>(
    "/kds/orders",
    { method: "POST", body: JSON.stringify(payload) }
  );
}

export async function updateKitchenOrderStatus(
  id: number,
  status: "pending" | "preparing" | "ready" | "served"
) {
  return apiFetch<{ status: string; message: string; data: KitchenOrder }>(
    `/kds/orders/${id}/status`,
    { method: "PATCH", body: JSON.stringify({ status }) }
  );
}

// ---------- B2B Franchise & Tenant Modules (#37) ----------
export async function getTenantModules() {
  return apiFetch<{ status: string; data: TenantModules }>("/tenant/modules");
}

export async function updateTenantModules(payload: Partial<TenantModules>) {
  return apiFetch<{ status: string; data: TenantModules }>("/tenant/modules", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function getFranchiseRoyalties(params?: {
  from?: string;
  to?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.from) qs.set("from", params.from);
  if (params?.to) qs.set("to", params.to);
  const query = qs.toString();
  return apiFetch<{ status: string; data: FranchiseRoyaltyReport }>(
    `/franchise/royalties${query ? `?${query}` : ""}`
  );
}

// ---------- Remote QR Supervisor Override (#41) ----------
export async function createOverrideRequest(payload?: {
  action?: string;
  reason?: string;
}) {
  return apiFetch<{ status: string; data: OverrideRequest }>(
    "/auth/override-requests",
    { method: "POST", body: JSON.stringify(payload ?? {}) }
  );
}

export async function getOverrideRequestStatus(token: string) {
  return apiFetch<{ status: string; data: OverrideRequest }>(
    `/auth/override-requests/${encodeURIComponent(token)}`
  );
}

export async function approveOverrideRequest(
  token: string,
  decision: "approved" | "rejected" = "approved"
) {
  return apiFetch<{ status: string; message: string; data: OverrideRequest }>(
    `/auth/override-requests/${encodeURIComponent(token)}/approve`,
    { method: "POST", body: JSON.stringify({ decision }) }
  );
}

// ---------- ERP & E-Commerce Integrations (#41 & #42) ----------
export async function exportErpGl(payload: {
  provider: "quickbooks" | "xero" | "sap";
  from?: string;
  to?: string;
}) {
  return apiFetch<{
    status: string;
    message: string;
    data: {
      provider: string;
      range: { from: string; to: string };
      entries: GlJournalEntry[];
    };
  }>("/integrations/erp/export-gl", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function syncEcommerceCatalog(payload: {
  provider: "shopify" | "woocommerce";
  store_url?: string;
}) {
  return apiFetch<{
    status: string;
    message: string;
    data: {
      provider: string;
      synced_count: number;
      synced_at: string;
    };
  }>("/integrations/ecommerce/sync", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getIntegrationLogs() {
  return apiFetch<{ status: string; data: IntegrationSyncLog[] }>(
    "/integrations/logs"
  );
}
