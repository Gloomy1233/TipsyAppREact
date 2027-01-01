export interface TypedWhenProps {
  label: string;
  mode: "date" | "time";
  /** "2027-01-31" or "21:30", as the browser writes it. Empty for nothing yet. */
  value: string;
  min?: string;
  max?: string;
  onChange: (value: string) => void;
}

/** Phones have a picker. Browsers have a field to type in: `TypedWhen.web.tsx`. */
export const TypedWhen: React.ComponentType<TypedWhenProps> | null = null;
