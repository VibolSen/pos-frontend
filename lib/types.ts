export type BuiltInRole =
  | "super_admin"
  | "admin"
  | "outlet_manager"
  | "supervisor"
  | "cashier"
  | "inventory_clerk"
  | "accountant"
  | "customer";

export type UserRole = BuiltInRole | (string & {});

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  capabilities?: string[];
  outlet_id: number | null;
  outlet_name?: string | null;
  outlet_code?: string | null;
  employee_id?: number | null;
  employee_code?: string | null;
  employee_designation?: string | null;
  department_name?: string | null;
  is_active?: boolean;
  has_pin?: boolean;
  biometrics_count?: number;
  email_verified_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface RoleMatrix {
  [role: string]: {
    name: string;
    capabilities: string[];
    is_system?: boolean;
  };
}

export interface Outlet {
  id: number;
  name: string;
  code: string;
  address: string | null;
  phone: string | null;
  receipt_header?: string | null;
  receipt_footer?: string | null;
  is_active: boolean | number;
  staff_count?: number;
  registers_count?: number;
  created_at?: string;
}

export interface ProductUnit {
  id: number;
  product_id: number;
  product_name?: string;
  product_sku?: string;
  base_price?: string | number;
  unit_name: string;
  conversion_factor: number;
  selling_price: string | number;
  cost_price?: string | number | null;
  barcode?: string | null;
  is_default?: boolean | number;
  is_active?: boolean | number;
}

export interface Product {
  id: number;
  name: string;
  sku: string;
  barcode?: string | null;
  description: string | null;
  price: string | number;
  selling_price?: string | number;
  cost_price: string | number;
  image_url: string | null;
  category_id: number | null;
  category?: string | null;
  category_name?: string | null;
  stock_on_hand?: string | number;
  min_reorder_point?: number;
  expiry_date?: string | null;
  is_active?: boolean | number;
  units?: ProductUnit[];
  // Returned by barcode lookup when a product_unit barcode matches
  unit_id?: number | null;
  unit_name?: string | null;
  conversion_factor?: number | null;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  parent_id: number | null;
  parent_name?: string | null;
  products_count?: number;
  created_at?: string;
}

export interface Brand {
  id: number;
  name: string;
  slug: string;
  logo: string | null;
  description: string | null;
  is_active: boolean | number;
  products_count?: number;
  created_at?: string;
}

export interface Shift {
  id: number;
  outlet_id: number;
  register_id: number;
  user_id: number;
  opened_at: string;
  closed_at: string | null;
  opening_float: string | number;
  expected_cash: string | number;
  counted_cash: string | number | null;
  cash_variance: string | number | null;
  variance_alert?: boolean;
  variance_threshold?: number;
  status: "open" | "closed";
  closing_note: string | null;
}

export interface ShiftSummary {
  opening_float: number;
  cash_sales: number;
  cash_in: number;
  cash_out: number;
  expected_cash: number;
}

export interface ActiveShiftData {
  shift: Shift;
  summary: ShiftSummary;
}

export interface HeldCartItem {
  product_id: number;
  unit_id?: number | null;
  unit_name?: string | null;
  unit_multiplier?: number | null;
  name: string;
  price: number;
  qty: number;
}

export interface HeldCart {
  id: string;
  user_name: string;
  customer_name: string;
  note: string;
  items: HeldCartItem[];
  total_items: number;
  held_at: string;
}

export interface SaleLine {
  product_id: number;
  variant_id?: number | null;
  product_name: string;
  unit_price: string | number;
  quantity: string | number;
  discount_amount: string | number;
  subtotal: string | number;
}

export interface Sale {
  id: number;
  outlet_id: number;
  register_id: number;
  shift_id: number | null;
  user_id: number;
  receipt_number: string;
  tax_invoice_number?: string | null;
  idempotency_key: string;
  subtotal: string | number;
  tax_total: string | number;
  service_charge?: string | number;
  discount_total: string | number;
  discount_reason?: string | null;
  grand_total: string | number;
  currency: string;
  status: string;
  order_type?: "dine_in" | "takeaway" | "delivery";
  table_id?: number | null;
  created_at: string;
}

export interface CheckoutResponse {
  sale: Sale;
  lines: SaleLine[];
  is_duplicate: boolean;
}

export interface InventoryBalance {
  balance_id: number;
  outlet_id: number;
  outlet_name: string;
  product_id: number;
  product_name: string;
  sku: string;
  barcode: string | null;
  price: string | number;
  cost_price: string | number;
  image: string | null;
  min_reorder_point: number;
  category_name: string | null;
  on_hand: string | number;
  reserved: string | number;
  available: string | number;
  is_low_stock: number;
}

export interface InventoryMovement {
  id: number;
  outlet_id: number;
  outlet_name: string;
  product_id: number;
  product_name: string;
  sku: string;
  movement_type: string;
  quantity: string | number;
  unit_cost: string | number | null;
  reference_type: string | null;
  reference_id: number | string | null;
  notes: string | null;
  user_name: string | null;
  created_at: string;
}

export interface ExpiredProduct {
  product_id: number;
  product_name: string;
  sku: string;
  barcode: string | null;
  price: string | number;
  cost_price: string | number;
  image: string | null;
  expiry_date: string;
  category_name: string | null;
  on_hand: string | number;
  days_left: number;
  status: "expired" | "expiring_soon";
}

export interface Customer {
  id: number;
  name: string;
  code: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  loyalty_points: number;
  total_spent: string | number;
  is_active: boolean | number;
  marketing_consent?: boolean | number;
  marketing_consent_at?: string | null;
  created_at?: string;
}

export interface Supplier {
  id: number;
  name: string;
  code: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  is_active: boolean | number;
  created_at?: string;
}

export interface Department {
  id: number;
  name: string;
  code: string;
  description: string | null;
  employees_count?: number;
  created_at?: string;
}

export interface Employee {
  id: number;
  employee_code: string;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  designation: string;
  employment_type: string;
  hire_date: string | null;
  salary: string | number;
  is_active: boolean | number;
  department_id: number | null;
  department_name: string | null;
  outlet_id: number | null;
  outlet_name: string | null;
  user_id?: number | null;
  user_name?: string | null;
  user_email?: string | null;
  user_role?: string | null;
  user_is_active?: boolean | number | null;
  shifts_count?: number;
  sales_count?: number;
  total_sales?: number;
  created_at?: string;
}

export interface DashboardSummary {
  metrics: {
    total_sales: number;
    total_sales_change: string;
    total_sales_return: number;
    total_sales_return_change: string;
    total_purchase: number;
    total_purchase_change: string;
    total_purchase_return: number;
    total_purchase_return_change: string;
    profit: number;
    profit_change: string;
    invoice_due: number;
    invoice_due_change: string;
    total_expenses: number;
    total_expenses_change: string;
    total_payment_returns: number;
    total_payment_returns_change: string;
  };
  counts: {
    low_stock: number;
    suppliers: number;
    customers: number;
    orders: number;
  };
}

export interface DashboardWidgets {
  top_selling: Array<{
    id: number;
    name: string;
    sku?: string;
    price: number | string;
    sales_count: number | string;
    total_revenue?: number | string;
    change?: string;
  }>;
  low_stock: Array<{
    id: number;
    name: string;
    sku: string;
    in_stock: number | string;
  }>;
  recent_sales: Array<{
    id: number;
    receipt_number?: string;
    date?: string;
    customer: string;
    grand_total?: number | string;
    total?: number | string;
    status: string;
    created_at?: string;
  }>;
  top_customers: Array<{
    name: string;
    country: string;
    orders: number;
    spent: number;
  }>;
}

export interface DashboardCharts {
  sales_purchases: Array<{ month: string; purchases: number; sales: number }>;
  sales_statics: Array<{ month: string; revenue: number; expense: number }>;
  top_categories: Array<{ name: string; percentage: number; sales: number }>;
}

export interface SaleRecord {
  id: number;
  receipt_number: string;
  tax_invoice_number?: string | null;
  outlet_id: number;
  outlet_name?: string | null;
  user_id: number;
  cashier_name?: string | null;
  subtotal: string | number;
  tax_total: string | number;
  service_charge?: string | number;
  discount_total: string | number;
  discount_reason?: string | null;
  grand_total: string | number;
  currency: string;
  status: string;
  order_type?: "dine_in" | "takeaway" | "delivery";
  table_id?: number | null;
  tender_type?: string | null;
  created_at: string;
}

export interface StockTransfer {
  id: number;
  transfer_number: string;
  from_outlet_id: number;
  to_outlet_id: number;
  from_outlet_name?: string;
  to_outlet_name?: string;
  created_by_name?: string | null;
  status: "dispatched" | "received" | "cancelled";
  dispatched_at: string;
  received_at: string | null;
  notes: string | null;
}

export interface ShiftHistoryItem {
  id: number;
  outlet_id: number;
  outlet_name?: string | null;
  register_id: number;
  user_id: number;
  cashier_name?: string | null;
  opened_at: string;
  closed_at: string | null;
  opening_float: string | number;
  expected_cash: string | number;
  counted_cash: string | number | null;
  cash_variance: string | number | null;
  variance_alert?: boolean;
  variance_threshold?: number;
  status: "open" | "closed";
  closing_note?: string | null;
}

export interface ShiftZReport {
  shift: ShiftHistoryItem;
  totals: {
    sales_count: number;
    gross_sales: number;
    discount_total: number;
    tax_total: number;
    net_sales: number;
    refunded_count: number;
    refunded_total: number;
  };
  tenders: Array<{
    tender_type: string;
    tx_count: number;
    total: string | number;
  }>;
  cash_drawer: {
    opening_float: number;
    cash_sales: number;
    cash_in: number;
    cash_out: number;
    expected_cash: number;
    counted_cash: number | null;
    cash_variance: number | null;
  };
  movements: Array<{
    id: number;
    type: "in" | "out";
    amount: string | number;
    reason: string;
    user_name?: string | null;
    created_at: string;
  }>;
}

export interface PurchaseOrder {
  id: number;
  po_number: string;
  outlet_id: number;
  outlet_name?: string | null;
  supplier_id: number | null;
  supplier_name?: string | null;
  created_by_name?: string | null;
  status: "draft" | "ordered" | "partially_received" | "received" | "cancelled";
  total_amount: string | number;
  expected_date: string | null;
  notes: string | null;
  ordered_at: string | null;
  received_at: string | null;
  created_at: string;
}

export interface PurchaseOrderItem {
  id: number;
  purchase_order_id: number;
  product_id: number;
  product_name: string;
  sku: string;
  quantity_ordered: number;
  quantity_received: number;
  unit_cost: string | number;
  subtotal: string | number;
}

export interface FinancialReport {
  range: { from: string; to: string };
  summary: {
    orders_count: number;
    gross_sales: number;
    discount_total: number;
    tax_total: number;
    net_sales: number;
    cogs: number;
    gross_profit: number;
    expenses_total?: number;
    net_profit?: number;
    refunds_total: number;
  };
  by_tender: Array<{ tender_type: string; tx_count: number; total: string | number }>;
  by_category: Array<{ category_name: string; units_sold: string | number; revenue: string | number }>;
  by_cashier: Array<{ cashier_name: string; orders_count: number; net_sales: string | number }>;
}

export type PromotionType = "percentage" | "fixed" | "bogo";
export type PromotionScope = "cart" | "product" | "category";

export interface Promotion {
  id: number;
  name: string;
  code: string | null;
  type: PromotionType;
  scope?: PromotionScope;
  target_ids?: number[];
  buy_qty?: number | null;
  get_qty?: number | null;
  reward_product_id?: number | null;
  value: string | number;
  min_spend: string | number;
  is_active: boolean | number;
  auto_apply?: boolean | number;
  event_name?: string | null;
  starts_at: string | null;
  ends_at: string | null;
  created_at?: string;
}

export interface PromoEvaluation {
  discount_amount: number;
  applied_promotions: Array<{
    id: number;
    name: string;
    code: string | null;
    event_name?: string | null;
    type: PromotionType;
    scope: PromotionScope;
    auto_apply: boolean;
    discount_amount: number;
  }>;
  free_items: Array<{
    promotion_id: number;
    promotion_name: string;
    product_id: number;
    product_name: string;
    quantity: number;
    in_cart: number;
  }>;
}

export interface SystemSettings {
  // Business & Store Profile
  store_name: string;
  store_legal_name?: string;
  store_phone?: string;
  store_email?: string;
  store_address?: string;
  store_website?: string;
  tax_id?: string;
  store_logo_url?: string;
  timezone?: string;
  date_format?: "DD/MM/YYYY" | "MM/DD/YYYY" | "YYYY-MM-DD";

  // Currency & Tax
  default_currency?: "USD" | "KHR";
  dual_currency_display?: "0" | "1";
  khr_exchange_rate: string;
  khr_rounding?: "1" | "100" | "500";
  tax_rate: string;
  tax_mode?: "exclusive" | "inclusive";
  tax_label?: string;

  // Payment Methods
  enable_cash?: "0" | "1";
  enable_khqr?: "0" | "1";
  enable_aba_payway?: "0" | "1";
  enable_split_payment?: "0" | "1";
  khqr_merchant_name?: string;
  khqr_account_id?: string;
  khqr_qr_image_url?: string;
  cash_quick_amounts?: string;

  // Receipt & Printer
  receipt_paper_size?: "80mm" | "58mm";
  receipt_prefix?: string;
  receipt_auto_print?: "0" | "1";
  receipt_copies?: string;
  receipt_show_logo?: "0" | "1";
  receipt_show_tax_id?: "0" | "1";
  receipt_show_cashier?: "0" | "1";
  receipt_show_customer?: "0" | "1";
  receipt_show_khr?: "0" | "1";
  receipt_show_barcode?: "0" | "1";
  receipt_header: string;
  receipt_footer: string;

  // POS & Shift Rules
  require_open_shift?: "0" | "1";
  blind_close_shift?: "0" | "1";
  allow_negative_stock?: "0" | "1";
  pin_required_discount?: "0" | "1";
  pin_required_void?: "0" | "1";
  pin_required_refund?: "0" | "1";
  max_cashier_discount_pct?: string;
  cash_variance_alert_threshold?: string;
  service_charge_pct?: string;

  // Tenant Plan & Module Toggles
  tenant_plan?: "starter" | "pro" | "enterprise";
  module_restaurant?: "0" | "1";
  module_franchise?: "0" | "1";
  module_hrm?: "0" | "1";
  module_integrations?: "0" | "1";
  franchise_royalty_pct?: string;

  // ERP & E-Commerce Integrations
  erp_provider?: "quickbooks" | "xero" | "sap";
  erp_enabled?: "0" | "1";
  ecom_provider?: "shopify" | "woocommerce";
  ecom_store_url?: string;
  ecom_enabled?: "0" | "1";

  // Inventory & PO
  low_stock_threshold?: string;
  expiry_alert_days?: string;
  po_prefix?: string;

  // Loyalty Program
  loyalty_enabled?: "0" | "1";
  loyalty_earn_rate: string;
  loyalty_redeem_rate: string;
  loyalty_min_redeem_points?: string;
  loyalty_max_redeem_pct?: string;

  // Appearance & Localization
  language?: "en" | "km";
  background_color?: string;
}

export interface Expense {
  id: number;
  outlet_id: number;
  outlet_name?: string | null;
  user_name?: string | null;
  category: string;
  title: string;
  amount: string | number;
  expense_date: string;
  notes: string | null;
  created_at?: string;
}

export interface AuditLog {
  id: number;
  user_id: number | null;
  user_name: string | null;
  action: string;
  entity_type: string | null;
  entity_id: number | null;
  description: string | null;
  created_at: string;
}

export interface CustomerOrder {
  id: number;
  order_number: string;
  user_id: number;
  outlet_id: number;
  outlet_name?: string | null;
  status: string;
  total_amount: string | number;
  notes: string | null;
  created_at: string;
}

export interface ProductBatch {
  id: number;
  outlet_id: number;
  outlet_name?: string | null;
  product_id: number;
  product_name?: string;
  sku?: string;
  batch_number: string;
  lot_number?: string | null;
  serial_number?: string | null;
  quantity: number;
  unit_cost: string | number;
  manufactured_date?: string | null;
  expiry_date?: string | null;
  status: "active" | "depleted" | "expired" | "recalled";
  notes?: string | null;
  created_at: string;
}

export interface StockTransferLine {
  id: number;
  transfer_id: number;
  product_id: number;
  product_name?: string;
  sku?: string;
  quantity: number;
}

export interface BiometricDevice {
  id: number;
  credential_id: string;
  device_name: string | null;
  last_used_at: string | null;
  created_at: string;
}

export interface GiftCard {
  id: number;
  code: string;
  customer_id?: number | null;
  customer_name?: string | null;
  initial_balance: string | number;
  current_balance: string | number;
  currency: "USD" | "KHR";
  status: "active" | "depleted" | "disabled" | "inactive" | "expired";
  expires_at?: string | null;
  created_at: string;
}

export interface EmvTransaction {
  id: number;
  reference: string;
  amount: string | number;
  currency: string;
  entry_mode: "chip" | "contactless" | "swipe";
  card_brand: string;
  card_last4: string;
  auth_code?: string | null;
  p2pe_token?: string | null;
  status: "pending" | "approved" | "declined" | "cancelled";
  decline_reason?: string | null;
  created_at: string;
}

export interface StaffLeader {
  rank: number;
  user_id: number;
  name: string;
  role: string;
  orders_count: number;
  total_sales: number;
  avg_ticket: number;
  badges: string[];
}

export interface OfflineSalePayload {
  outlet_id: number;
  register_id: number;
  shift_id?: number | null;
  idempotency_key: string;
  items: Array<{ product_id: number; variant_id?: number | null; unit_id?: number | null; quantity: number }>;
  tender_type: string;
  payments?: Array<{
    tender_type: "cash" | "khqr" | "aba_payway" | "card" | "gift_card";
    amount: number;
  }>;
  currency?: "USD" | "KHR";
  tax_total?: number;
  service_charge?: number;
  discount_total?: number;
  discount_reason?: string;
  customer_id?: number;
  redeem_points?: number;
  gift_card_code?: string;
  emv_reference?: string;
  order_type?: "dine_in" | "takeaway" | "delivery";
  table_id?: number | null;
  training_mode?: boolean;
}

export interface CustomerDetail {
  customer: Customer;
  sales: Array<{
    id: number;
    receipt_number: string;
    grand_total: string | number;
    currency: string;
    status: string;
    created_at: string;
    outlet_name?: string | null;
  }>;
  gift_cards: GiftCard[];
}

export interface SupplierDetail {
  supplier: Supplier;
  total_po_spend: number;
  purchase_orders: PurchaseOrder[];
}

export interface EmployeeDetail {
  employee: Employee;
  recent_shifts: ShiftHistoryItem[];
  payroll_expenses: Expense[];
}

export interface UserDetail {
  user: User;
  biometrics: BiometricDevice[];
  recent_audit_logs: AuditLog[];
}

export interface OutletDetail {
  outlet: Outlet;
  summary: {
    total_sales: number;
    low_stock_count: number;
  };
  staff: Array<{
    id: number;
    name: string;
    email: string;
    role: string;
    is_active: boolean | number;
  }>;
  employees: Array<{
    id: number;
    employee_code: string;
    full_name: string;
    designation: string;
    employment_type: string;
    is_active: boolean | number;
    department_name?: string | null;
  }>;
}

export interface ProductDetail extends Product {
  category_name?: string | null;
  balances?: Array<{
    id: number;
    outlet_id: number;
    outlet_name?: string | null;
    on_hand: number;
    reserved: number;
    available: number;
  }>;
  batches?: ProductBatch[];
  movements?: Array<{
    id: number;
    movement_type: string;
    quantity_change: number;
    notes?: string | null;
    user_name?: string | null;
    outlet_name?: string | null;
    created_at: string;
  }>;
}

export interface ReasonCodeReport {
  range: { from: string; to: string };
  discount_reasons: Array<{
    user_id: number | null;
    staff_name: string;
    reason: string;
    count: number;
    total_amount: string | number;
  }>;
  void_refund_reasons: Array<{
    user_id: number | null;
    staff_name: string;
    action: string;
    reason: string;
    count: number;
  }>;
  by_staff: Array<{
    user_id: number | null;
    staff_name: string;
    discount_count: number;
    discount_total: number;
    void_count: number;
    refund_count: number;
    total_incidents: number;
  }>;
}

export interface RestaurantTable {
  id: number;
  outlet_id: number;
  outlet_name?: string | null;
  name: string;
  zone: string;
  seats: number;
  status: "open" | "occupied" | "waiting_bill" | "cleaning";
  assigned_user_id?: number | null;
  assigned_user_name?: string | null;
  notes?: string | null;
}

export interface ProductModifier {
  id: number;
  product_id: number | null;
  product_name?: string | null;
  group_name: string;
  name: string;
  price_delta: string | number;
  is_required: boolean | number;
  is_active: boolean | number;
}

export interface KitchenOrderItem {
  name: string;
  quantity: number;
  unit_name?: string | null;
  modifiers?: string[];
  notes?: string | null;
}

export interface KitchenOrder {
  id: number;
  outlet_id: number;
  sale_id?: number | null;
  table_id?: number | null;
  table_name?: string | null;
  table_zone?: string | null;
  ticket_number: string;
  order_type: "dine_in" | "takeaway" | "delivery";
  station: string;
  status: "pending" | "preparing" | "ready" | "served";
  items: KitchenOrderItem[];
  notes?: string | null;
  fired_at?: string | null;
  completed_at?: string | null;
  created_at: string;
}

export interface TenantModules {
  tenant_plan: "starter" | "pro" | "enterprise";
  module_restaurant: boolean;
  module_franchise: boolean;
  module_hrm: boolean;
  module_integrations: boolean;
  franchise_royalty_pct: number;
}

export interface FranchiseRoyaltyReport {
  range: { from: string; to: string };
  royalty_pct: number;
  total_revenue: number;
  total_royalty_due: number;
  outlets: Array<{
    outlet_id: number;
    outlet_name: string;
    outlet_code: string;
    orders_count: number;
    gross_revenue: number;
    royalty_pct: number;
    royalty_due: number;
  }>;
}

export interface OverrideRequest {
  id: number;
  token: string;
  action: string;
  reason?: string | null;
  requested_by: number;
  requested_by_name?: string | null;
  approved_by?: number | null;
  approved_by_name?: string | null;
  approved_by_role?: string | null;
  status: "pending" | "approved" | "rejected" | "expired";
  expires_at: string;
  created_at: string;
}

export interface GlJournalEntry {
  date: string;
  account_code: string;
  account_name: string;
  debit: number;
  credit: number;
  memo: string;
}

export interface IntegrationSyncLog {
  id: number;
  provider: string;
  direction: string;
  records_processed: number;
  status: string;
  summary: string | null;
  triggered_by?: number | null;
  triggered_by_name?: string | null;
  created_at: string;
}
