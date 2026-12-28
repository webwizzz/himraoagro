import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

const control =
  "peer w-full border-b-2 border-ink/45 bg-transparent py-3 text-xl font-medium text-ink outline-none transition-colors placeholder:text-ink/60 hover:border-ink focus:border-ink aria-invalid:border-[#a32a00]";

function Shell({
  id,
  label,
  optional,
  error,
  className,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  error?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-base font-semibold">
        {label}
        {optional && <span className="font-normal"> (optional)</span>}
      </label>
      <div className="relative">
        {children}
        {/* Juice line that fills the field while you type */}
        <span
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-1 origin-left scale-x-0 rounded-full bg-rind transition-transform duration-700 ease-juice peer-focus:scale-x-100"
        />
      </div>
      <p id={`${id}-error`} className="min-h-6 pt-1 text-base font-medium text-[#8f2500]">
        {error}
      </p>
    </div>
  );
}

type Common = {
  name: string;
  label: string;
  optional?: boolean;
  error?: string;
  wrap?: string;
};

const aria = (name: string, error?: string) => ({
  id: name,
  "aria-invalid": error ? true : undefined,
  "aria-describedby": error ? `${name}-error` : undefined,
});

export function TextField({
  name,
  label,
  optional,
  error,
  wrap,
  ...props
}: Common & Omit<ComponentProps<"input">, "name">) {
  return (
    <Shell id={name} {...{ label, optional, error }} className={wrap}>
      <input
        name={name}
        required={!optional}
        className={control}
        {...aria(name, error)}
        {...props}
      />
    </Shell>
  );
}

export function TextArea({
  name,
  label,
  optional,
  error,
  wrap,
  ...props
}: Common & Omit<ComponentProps<"textarea">, "name">) {
  return (
    <Shell id={name} {...{ label, optional, error }} className={wrap}>
      <textarea
        name={name}
        required={!optional}
        rows={3}
        className={cn(control, "block resize-y")}
        {...aria(name, error)}
        {...props}
      />
    </Shell>
  );
}

export function SelectField({
  name,
  label,
  optional,
  error,
  wrap,
  options,
  placeholder,
  ...props
}: Common &
  Omit<ComponentProps<"select">, "name"> & {
    options: readonly { value: string; label: string }[];
    placeholder?: string;
  }) {
  return (
    <Shell id={name} {...{ label, optional, error }} className={wrap}>
      <select
        name={name}
        required={!optional}
        className={cn(control, "cursor-pointer appearance-none pr-10")}
        {...aria(name, error)}
        {...props}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <svg
        aria-hidden
        viewBox="0 0 20 20"
        className="pointer-events-none absolute top-1/2 right-1 size-5 -translate-y-1/2 fill-none stroke-current stroke-[2.5]"
      >
        <path d="M4 7l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </Shell>
  );
}
