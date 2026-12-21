import type { ReactNode } from "react";

type FormFieldProps = {
  label: string;
  name: string;
  type?: string;
  placeholder?: string;
  required?: boolean;
};

export default function FormField({
  label,
  name,
  type = "text",
  placeholder,
  required = true,
}: FormFieldProps) {
  return (
    <label className="block min-w-0">
      <span className="mb-2 block text-[11px] font-semibold tracking-wide text-text-secondary">
        {label}
        {!required && (
          <span className="ml-1 font-normal text-text-muted">(Optional)</span>
        )}
      </span>

      <input
        type={type}
        name={name}
        placeholder={placeholder}
        required={required}
        className="sepy-checkout-control h-12.5 w-full rounded-[3px] border border-[#deded8] bg-white px-3.5 text-[13px] text-text-primary placeholder:text-[#999992] transition-colors hover:border-[#aaa9a1] focus:border-text-primary focus:outline-none focus-visible:outline-none"
      />
    </label>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="mb-5 text-[15px] font-semibold tracking-[-0.02em] text-text-primary">
      {children}
    </h2>
  );
}
