import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

type Shared = {
  name: string;
  label: string;
  optional?: boolean;
  error?: string;
};

const control =
  "w-full rounded-2xl bg-mist px-4 py-3.5 text-lg text-leaf-950 inset-ring-2 inset-ring-transparent transition-shadow duration-200 placeholder:text-leaf-950/60 hover:inset-ring-leaf-200 focus:outline-none focus:inset-ring-leaf-700 aria-invalid:inset-ring-label";

function Label({ name, label, optional }: Shared) {
  return (
    <label htmlFor={name} className="mb-2 block font-semibold">
      {label}
      {optional && <span className="font-normal text-leaf-950/70"> (optional)</span>}
    </label>
  );
}

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-2 font-medium text-label">
      {message}
    </p>
  );
}

const describe = ({ name, error }: Shared) => ({
  id: name,
  name,
  "aria-invalid": error ? true : undefined,
  "aria-describedby": error ? `${name}-error` : undefined,
});

export function TextField({
  className,
  label,
  optional,
  error,
  ...input
}: Shared & Omit<ComponentProps<"input">, "name">) {
  const shared = { name: input.name, label, optional, error };
  return (
    <div className={className}>
      <Label {...shared} />
      <input {...input} {...describe(shared)} required={!optional} className={control} />
      <FieldError id={`${input.name}-error`} message={error} />
    </div>
  );
}

export function TextArea({
  className,
  label,
  optional,
  error,
  ...input
}: Shared & Omit<ComponentProps<"textarea">, "name">) {
  const shared = { name: input.name, label, optional, error };
  return (
    <div className={className}>
      <Label {...shared} />
      <textarea
        rows={4}
        {...input}
        {...describe(shared)}
        required={!optional}
        className={cn(control, "resize-y")}
      />
      <FieldError id={`${input.name}-error`} message={error} />
    </div>
  );
}
