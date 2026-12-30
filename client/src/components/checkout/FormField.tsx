type FormFieldProps = {
  label: string;
  name: string;
  type?: string;
  placeholder?: string;
  required?: boolean;
  autoComplete?: string;
  inputMode?: "text" | "tel" | "numeric";
  value?: string;
  onChange?: (value: string) => void;
  disabled?: boolean;
};

export default function FormField({
  name,
  type = "text",
  placeholder,
  required = true,
  autoComplete,
  inputMode,
  value,
  onChange,
  disabled = false,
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
        value={value}
        onChange={
          onChange ? (event) => onChange(event.target.value) : undefined
        }
        disabled={disabled}
        className="sepy-checkout-control h-11 w-full border border-border bg-white px-4 text-[13px] text-[#20201c] font-bold placeholder:text-[#5f5f5a] transition-all duration-200 hover:border-[#999991] focus:border-[#44443d] focus:outline-none focus:ring-1 ring-[#44443d] disabled:cursor-not-allowed disabled:bg-[#f6f6f3] disabled:opacity-70"
      />
    </label>
  );
}
