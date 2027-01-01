"use client";

import { createContext, useContext, useReducer, ReactNode } from "react";
import { OrderState, createInitialOrderState, resetOrderState } from "./order-state";
import { Chart, MotifResponse, Order } from "./api";

type Action =
  | { type: "reset" }
  | { type: "setLoader"; payload: boolean }
  | { type: "setError"; payload: string }
  | { type: "clearError" }
  | { type: "setMotif"; payload: MotifResponse }
  | { type: "setChart"; payload: Chart }
  | { type: "setOrder"; payload: Order }
  | { type: "setUploadedFile"; payload: File }
  | { type: "setKnotsPerInch"; payload: number }
  | { type: "setDesignDimensions"; payload: { width_ft: number; length_ft: number } }
  | { type: "setDesignLook"; payload: { background_colour: string | null; border: boolean } }
  | { type: "proceedToDesign" }
  | { type: "proceedToRequest"; payload?: Order }
  | { type: "proceedToStatus" }
  | { type: "proceedToAccept" }
  | { type: "proceedToPassport" };

function orderStateReducer(state: OrderState, action: Action): OrderState {
  switch (action.type) {
    case "reset":
      return resetOrderState();

    case "setLoader":
      return { ...state, isLoading: action.payload };

    case "setError":
      return { ...state, error: action.payload, isLoading: false };

    case "clearError":
      return { ...state, error: undefined };

    case "setMotif":
      return {
        ...state,
        motif: action.payload,
        isLoading: false,
        error: undefined,
        selectedMotif: action.payload,
        chart: undefined, // it was made from the motif before
      };

    case "setChart":
      return { ...state, chart: action.payload };

    case "setKnotsPerInch":
      return { ...state, knots_per_inch: action.payload };

    case "setDesignDimensions":
      return { ...state, dimensions: action.payload };

    case "setDesignLook":
      return { ...state, look: action.payload };

    case "setOrder":
      return { ...state, order: action.payload, isLoading: false, error: undefined };

    case "setUploadedFile":
      return { ...state, uploadedFile: action.payload };

    case "proceedToDesign":
      return { ...state, step: "design", error: undefined };

    case "proceedToRequest":
      return { ...state, step: "request" };

    case "proceedToStatus":
      return { ...state, step: "status" };

    case "proceedToAccept":
      return { ...state, step: "accept" };

    case "proceedToPassport":
      return { ...state, step: "passport" };

    default:
      return state;
  }
}

interface OrderContextType {
  state: OrderState;
  dispatch: React.Dispatch<Action>;
  setLoader: (loading: boolean) => void;
  setError: (error: string) => void;
  clearError: () => void;
  reset: () => void;
  setMotif: (motif: MotifResponse) => void;
  setChart: (chart: Chart) => void;
  setOrder: (order: Order) => void;
  setUploadedFile: (file: File) => void;
  proceedToDesign: () => void;
  proceedToRequest: (order?: Order) => void;
  proceedToStatus: () => void;
  proceedToAccept: () => void;
  proceedToPassport: () => void;
}

const OrderContext = createContext<OrderContextType | undefined>(undefined);

export function OrderProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(orderStateReducer, createInitialOrderState());

  const setLoader = (loading: boolean) => {
    dispatch({ type: "setLoader", payload: loading });
  };

  const setError = (error: string) => {
    dispatch({ type: "setError", payload: error });
  };

  const clearError = () => {
    dispatch({ type: "clearError" });
  };

  const reset = () => {
    dispatch({ type: "reset" });
  };

  const setMotif = (motif: MotifResponse) => {
    dispatch({ type: "setMotif", payload: motif });
  };

  const setChart = (chart: Chart) => {
    dispatch({ type: "setChart", payload: chart });
  };

  const setOrder = (order: Order) => {
    dispatch({ type: "setOrder", payload: order });
  };

  const setUploadedFile = (file: File) => {
    dispatch({ type: "setUploadedFile", payload: file });
  };

  const proceedToDesign = () => {
    dispatch({ type: "proceedToDesign" });
  };

  const proceedToRequest = (order?: Order) => {
    if (order) {
      dispatch({ type: "setOrder", payload: order });
    }
    dispatch({ type: "proceedToRequest" });
  };

  const proceedToStatus = () => {
    dispatch({ type: "proceedToStatus" });
  };

  const proceedToAccept = () => {
    dispatch({ type: "proceedToAccept" });
  };

  const proceedToPassport = () => {
    dispatch({ type: "proceedToPassport" });
  };

  return (
    <OrderContext.Provider
      value={{
        state,
        dispatch,
        setLoader,
        setError,
        clearError,
        reset,
        setMotif,
        setChart,
        setOrder,
        setUploadedFile,
        proceedToDesign,
        proceedToRequest,
        proceedToStatus,
        proceedToAccept,
        proceedToPassport,
      }}
    >
      {children}
    </OrderContext.Provider>
  );
}

export function useOrderState() {
  const context = useContext(OrderContext);
  if (!context) {
    throw new Error("useOrderState must be used within an OrderProvider");
  }
  return context;
}