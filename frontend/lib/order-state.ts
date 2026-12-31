/**
 * KALASetu Order State Management
 * Centralized state for the complete order flow
 */

import { Chart, MotifResponse, Order } from "./api";

export type OrderStep = "upload" | "design" | "request" | "status" | "accept" | "passport";

export type OrderState = {
  step: OrderStep;
  order?: Order;
  chart?: Chart;
  motif?: MotifResponse;
  error?: string;
  isLoading?: boolean;
  uploadedFile?: File;
  selectedMotif?: MotifResponse;
  dimensions?: {
    width_ft: number;
    length_ft: number;
  };
  knots_per_inch?: number;
  /** What the carpet is drawn with, besides its size. */
  look?: { background_colour: string | null; border: boolean };
};

export const createInitialOrderState = (): OrderState => ({
  step: "upload",
});

/**
 * Update order state immutably
 */
export const updateOrderState = (
  state: OrderState,
  updates: Partial<OrderState>
): OrderState => ({
  ...state,
  ...updates,
});

/**
 * Reset order state to initial values
 */
export const resetOrderState = (): OrderState => ({
  step: "upload",
});

/**
 * Transition to a specific step
 */
export const goToStep = (
  state: OrderState,
  step: OrderStep
): OrderState => ({
  ...state,
  step,
  error: undefined,
  isLoading: false,
});

/**
 * Progress through the order flow
 * upload -> design -> request -> status -> accept -> passport
 */
export const canProceedToNextStep = (step: OrderStep): boolean => {
  const stepOrder: OrderStep[] = [
    "upload",
    "design",
    "request",
    "status",
    "accept",
    "passport",
  ];
  const currentIndex = stepOrder.indexOf(step);
  return currentIndex < stepOrder.length - 1;
};

export const getNextStep = (step: OrderStep): OrderStep | null => {
  const stepOrder: OrderStep[] = [
    "upload",
    "design",
    "request",
    "status",
    "accept",
    "passport",
  ];
  const currentIndex = stepOrder.indexOf(step);
  if (currentIndex < stepOrder.length - 1) {
    return stepOrder[currentIndex + 1];
  }
  return null;
};

/**
 * Progress to next step
 */
export const progressToNextStep = (state: OrderState): OrderState => {
  const nextStep = getNextStep(state.step);
  if (!nextStep) return state;

  return goToStep(state, nextStep);
};

/**
 * Type guard for OrderState
 */
export const isOrderState = (data: unknown): data is OrderState => {
  if (typeof data !== "object" || data === null) return false;
  const state = data as Record<string, unknown>;

  const validSteps: OrderStep[] = [
    "upload",
    "design",
    "request",
    "status",
    "accept",
    "passport",
  ];

  return (
    typeof state.step === "string" &&
    validSteps.includes(state.step as OrderStep)
  );
};

/**
 * Selectors for order state
 */
export const selectCurrentOrder = (state: OrderState): Order | null => state.order ?? null;
export const selectCurrentChart = (state: OrderState): Chart | null => state.chart ?? null;
export const selectCurrentMotif = (state: OrderState): MotifResponse | null => state.motif ?? null;
export const selectIsLoading = (state: OrderState): boolean => !!state.isLoading;
export const selectHasError = (state: OrderState): boolean => !!state.error;