/**
 * KALASetu API client with mock support
 * Typed client covering 7 endpoints from AGENTS.md §5
 */

const MOTIF_TIMEOUT_MS = 100000;  // 100s for motif upload (slow, image + Gemini)
const CHART_TIMEOUT_MS = 30000;   // 30s for chart generation

export type Colour = {
  hex: string;
  name: string;
  knots: number;
  percent: number;
  wool_kg: number;
};

export type Chart = {
  chart_id: string;
  preview_url: string;
  chart_url: string;
  width_ft?: number; // not in the sample data
  length_ft?: number;
  grid_width: number;
  grid_height: number;
  total_knots: number;
  colours: Colour[];
  wool_kg_per_sqm: number;
  is_estimate: boolean;
};

export type Customer = { name: string; city: string };
export type Artisan = { name: string; place: string; experience_years: number };

export type Quote = {
  price_inr: number;
  days: number;
  artisan?: Artisan | null; // not in older quotes
};

export type Order = {
  id: string;
  chart_id: string;
  chart: Chart;
  budget_inr: number;
  deadline_days: number;
  customer?: Customer | null; // not in older orders
  status: "requested" | "quoted" | "accepted";
  quote: Quote | null;
  created_at: string;
};

export type MotifResponse = {
  design_id: string;
  motif_name: string;
  motif_url: string;
  confidence: number;
  source?: string; // "live", "saved", or "photo": cut from the customer's photo, without AI
  box_2d?: number[] | null; // [ymin, xmin, ymax, xmax], 0 to 1000. Older servers do not send it
};

export type ApiResponse<T> = T | { error: string; message?: string };

/** The server answered that this order does not exist, so trying again will not help. */
export const isNotFound = (result: { error: string }) => result.error === "Order not found";

/** Base input every chart needs; size and density default to 5 x 7 ft @ 8 knots/inch. */
export type ChartInput = {
  design_id: string;
  width_ft?: number;
  length_ft?: number;
  knots_per_inch?: number;
  max_colours?: number;
  background_colour?: string | null; // "#RRGGBB"; null keeps the motif's own
  border?: boolean;
};

/** Build the chart object from a motif and the chosen size/density. Pure, no network. */
export const buildChart = (input: ChartInput): Chart => {
  const widthFt = input.width_ft ?? 5;
  const lengthFt = input.length_ft ?? 7;
  const kpi = input.knots_per_inch ?? 8;
  const maxColours = input.max_colours ?? 5;

  // 1 ft = 12 in; knots per inch per direction, so knots per sq ft = kpi * kpi * 144.
  const gridWidth = widthFt * kpi * 12;
  const gridHeight = lengthFt * kpi * 12;
  const totalKnots = widthFt * lengthFt * kpi * kpi * 144;

  const colourDefs = [
    { hex: "#D95B32", name: "Terracotta", percent: 20 },
    { hex: "#1C1F4A", name: "Indigo", percent: 40 },
    { hex: "#F6C33D", name: "Marigold", percent: 20 },
    { hex: "#1E8C7F", name: "Teal", percent: 10 },
    { hex: "#D83F7D", name: "Pink", percent: 10 },
    { hex: "#8A6D3B", name: "Olive", percent: 5 },
    { hex: "#6A7DDB", name: "Blue", percent: 5 },
    { hex: "#A9C4D8", name: "Blue-grey", percent: 5 },
  ];

  const chosen = colourDefs.slice(0, Math.max(1, Math.min(8, maxColours)));
  const totalPercent = chosen.reduce((sum, c) => sum + c.percent, 0);

  // Wool is priced per square metre. The carpet area is in square feet, so
  // convert: 1 sq ft = 0.09290304 sq m. 4.0 kg/sqm over 5 x 7 ft = 13 kg.
  const woolKgPerSqm = 4.0;
  const areaSqM = widthFt * lengthFt * 0.09290304;
  const totalWoolKg = woolKgPerSqm * areaSqM;

  const colours = chosen.map((c) => {
    const knots = Math.round((totalKnots * c.percent) / totalPercent);
    return {
      hex: c.hex,
      name: c.name,
      knots,
      percent: Math.round((c.percent / totalPercent) * 100),
      wool_kg: Number(((totalWoolKg * c.percent) / totalPercent).toFixed(1)),
    };
  });

  return {
    chart_id: `mock-chart-${widthFt}x${lengthFt}-${kpi}-${chosen.length}`,
    preview_url: "/placeholder-motif.svg",
    chart_url: "/placeholder-motif.svg",
    grid_width: gridWidth,
    grid_height: gridHeight,
    total_knots: totalKnots,
    colours,
    wool_kg_per_sqm: 4.0,
    is_estimate: true,
  };
};

export const getApiBase = (): string => {
  return process.env.NEXT_PUBLIC_API_URL || process.env.NEXT_PUBLIC_API_BASE_URL || "";
};

const checkMocksEnabled = (): boolean => {
  return process.env.NEXT_PUBLIC_USE_MOCKS === "true";
};

const fetchWithTimeout = async <T>(
  url: string,
  options: RequestInit = {},
  timeoutMs = CHART_TIMEOUT_MS
): Promise<T> => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      let errorData: { error: string; message?: string } = {
        error: `HTTP ${response.status}`,
      };
      try {
        const data = await response.json();
        errorData = {
          error: data.detail || data.error || data.message || `HTTP ${response.status}`,
          message: data.detail || data.message,
        };
      } catch {
        errorData = { error: `HTTP ${response.status}` };
      }
      throw errorData;
    }

    return await response.json();
  } catch (err) {
    clearTimeout(timeoutId);
    if (err && typeof err === "object" && "error" in err) {
      throw err;
    }
    throw { error: "Network error", message: "Unable to reach server" };
  }
};

// Mock fixtures
const mockMotif = async (): Promise<MotifResponse> => {
  const res = await fetch("/lib/mocks/motif.json");
  return res.json();
};

const mockChart = async (input: ChartInput): Promise<Chart> => {
  return buildChart(input);
};

const mockOrders = async (): Promise<Order[]> => {
  const res = await fetch("/lib/mocks/orders.json");
  return res.json();
};

const mockOrder = async (id: string): Promise<Order> => {
  const res = await fetch(`/lib/mocks/order_${id}.json`);
  if (res.ok) {
    return res.json();
  }
  throw { error: "Order not found" };
};

// API client functions
/** With a box the server skips the AI and cuts the photo exactly there. */
export const uploadMotif = async (file: File, box?: number[]): Promise<ApiResponse<MotifResponse>> => {
  if (checkMocksEnabled()) {
    try {
      const motif = await mockMotif();
      return box ? { ...motif, source: "photo", box_2d: box } : motif;
    } catch (err) {
      return { error: "Failed to load mock motif", message: String(err) };
    }
  }

  const formData = new FormData();
  formData.append("image", file);
  if (box) formData.append("box", box.join(","));

  try {
    return await fetchWithTimeout<MotifResponse>(`${getApiBase()}/api/motif`, {
      method: "POST",
      body: formData,
    }, MOTIF_TIMEOUT_MS);
  } catch (err) {
    return err as { error: string; message?: string };
  }
};

export const makeChart = async (input: ChartInput): Promise<ApiResponse<Chart>> => {
  if (checkMocksEnabled()) {
    try {
      return await mockChart(input);
    } catch (err) {
      return { error: "Failed to load mock chart", message: String(err) };
    }
  }

  try {
    return await fetchWithTimeout<Chart>(`${getApiBase()}/api/chart`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
    });
  } catch (err) {
    return err as { error: string; message?: string };
  }
};

export const createOrder = async (input: {
  chart_id: string;
  budget_inr: number;
  deadline_days: number;
  customer?: Customer;
}): Promise<ApiResponse<Order>> => {
  if (checkMocksEnabled()) {
    return {
      id: "mock-order-1",
      chart_id: input.chart_id,
      chart: buildChart({ design_id: "mock-001" }),
      budget_inr: input.budget_inr,
      deadline_days: input.deadline_days,
      customer: input.customer ?? null,
      status: "requested",
      quote: null,
      created_at: new Date().toISOString(),
    };
  }

  try {
    return await fetchWithTimeout<Order>(`${getApiBase()}/api/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
    });
  } catch (err) {
    return err as { error: string; message?: string };
  }
};

export const getOrder = async (id: string): Promise<ApiResponse<Order>> => {
  if (checkMocksEnabled()) {
    try {
      return await mockOrder(id);
    } catch (err) {
      return { error: "Order not found", message: String(err) };
    }
  }

  try {
    return await fetchWithTimeout<Order>(`${getApiBase()}/api/orders/${id}`, {
      method: "GET",
    });
  } catch (err) {
    return err as { error: string; message?: string };
  }
};

export const getOrders = async (): Promise<ApiResponse<Order[]>> => {
  if (checkMocksEnabled()) {
    try {
      return await mockOrders();
    } catch (err) {
      return { error: "Failed to load orders", message: String(err) };
    }
  }

  try {
    return await fetchWithTimeout<Order[]>(`${getApiBase()}/api/orders`, {
      method: "GET",
    });
  } catch (err) {
    return err as { error: string; message?: string };
  }
};

export const submitQuote = async (
  orderId: string,
  quote: { price_inr: number; days: number }
): Promise<ApiResponse<Order>> => {
  if (checkMocksEnabled()) {
    return {
      id: orderId,
      chart_id: "mock-chart-001",
      chart: buildChart({ design_id: "mock-001" }),
      budget_inr: 15000,
      deadline_days: 14,
      status: "quoted",
      quote,
      created_at: new Date().toISOString(),
    };
  }

  try {
    return await fetchWithTimeout<Order>(`${getApiBase()}/api/orders/${orderId}/quote`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(quote),
    });
  } catch (err) {
    return err as { error: string; message?: string };
  }
};

export const acceptOrder = async (orderId: string): Promise<ApiResponse<Order>> => {
  if (checkMocksEnabled()) {
    return {
      id: orderId,
      chart_id: "mock-chart-001",
      chart: buildChart({ design_id: "mock-001" }),
      budget_inr: 15000,
      deadline_days: 14,
      status: "accepted",
      quote: { price_inr: 12000, days: 10 },
      created_at: new Date().toISOString(),
    };
  }

  try {
    return await fetchWithTimeout<Order>(`${getApiBase()}/api/orders/${orderId}/accept`, {
      method: "POST",
    });
  } catch (err) {
    return err as { error: string; message?: string };
  }
};

// Type guards
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const isOrder = (data: any): data is Order => {
  return (
    typeof data === "object" &&
    data !== null &&
    typeof data.id === "string" &&
    typeof data.chart_id === "string" &&
    typeof data.status === "string"
  );
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const isMotifResponse = (data: any): data is MotifResponse => {
  return (
    typeof data === "object" &&
    data !== null &&
    typeof data.design_id === "string" &&
    typeof data.motif_name === "string"
  );
};

// Re-export types that live in order-state.ts for convenient imports
export type { OrderState } from "./order-state";
export { createInitialOrderState, resetOrderState } from "./order-state";