// Example scenarios file — copy to app/dev-harness/<feature>/scenarios.tsx and replace with the
// feature's real component and the SAME fixtures the tests use (import the project's test factories).
// TEMPORARY: do not commit.
import type { HarnessScenario } from "./Harness";
import { OfferProductSummary } from "@/components/best-offer/offer/OfferProductSummary";
import { productDetail, capacity, color } from "@/__tests__/helpers/productFactories";
import type { ProductDetail } from "@/lib/types/product.type";

type S = { product: ProductDetail; selected: Record<string, string> };

const byCapacity = productDetail({
  name: "iPhone 17 Pro",
  price: 80900,
  colors: [
    color({
      id: "black",
      capacities: [capacity({ id: "128", label: "128GB" }), capacity({ id: "256", label: "256GB", available: false })],
    }),
  ],
});

// The real page applies a selection by re-rendering with new props; do the same here.
const card = ({ state, setState, log }: { state: S; setState: (s: S) => void; log: (l: string) => void }) => (
  <OfferProductSummary
    product={state.product}
    selectedByGroup={state.selected}
    onOptionChange={(group, id) => {
      log(`onOptionChange("${group}", "${id}")`);
      setState({ ...state, selected: { ...state.selected, [group]: id } });
    }}
  />
);

export const SCENARIOS: Record<string, HarnessScenario<S>> = {
  "TC-PCARD-043": {
    title: "badge หมดชั่วคราวตามสถานะของความจุที่เลือก",
    expected: "128GB ไม่มี badge · 256GB (หมด) มี badge",
    frames: [{ product: byCapacity, selected: { color: "black", storage: "128" } }],
    render: card,
  },
};
