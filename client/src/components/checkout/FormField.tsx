import type { ReactNode } from "react";

type FormFieldProps = {
  label: string;
  name: string;
  type?: string;
  placeholder?: string;
  required?: boolean;
  autoComplete?: string;
  inputMode?: "text" | "tel" | "numeric";
};

export default function FormField({
  name,
  type = "text",
  placeholder,
  required = true,
  autoComplete,
  inputMode,
}: FormFieldProps) {
  return (
    <label className="block min-w-0">
      <input
        type={type}
        name={name}
        placeholder={placeholder}
        required={required}
        autoComplete={autoComplete}
        inputMode={inputMode}
        className="sepy-checkout-control h-11 w-full border border-border bg-white px-4 text-[13px] text-[#20201c] font-bold placeholder:text-[#5f5f5a] transition-all duration-200 hover:border-[#999991] focus:border-[#44443d] focus:outline-none focus:ring-1 ring-[#44443d]"
      />
    </label>
  );
}
