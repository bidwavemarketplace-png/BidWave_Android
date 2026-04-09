export type ShippingOption = {
  id: string;
  label: string;
};

export const shippingOptions: ShippingOption[] = [
  { id: "courier_home", label: "Courier to address" },
  { id: "pickup_point", label: "Pickup point" },
  { id: "personal_pickup", label: "Personal pickup" }
];

export const findShippingLabel = (id?: string) =>
  shippingOptions.find((item) => item.id === id)?.label ?? id ?? "";

export const normalizeCardSummary = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) {
    return "";
  }

  if (/^\d{4}$/.test(trimmed)) {
    return `Visa ending ${trimmed}`;
  }

  return trimmed;
};
