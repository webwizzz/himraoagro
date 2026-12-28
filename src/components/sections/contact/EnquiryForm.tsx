"use client";

import { useSearchParams } from "next/navigation";
import {
  startTransition,
  Suspense,
  useActionState,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { sendEnquiry } from "@/app/contact/actions";
import { Button } from "@/components/ui/Button";
import { FieldError, TextArea, TextField } from "@/components/ui/Field";
import { buyerTypes } from "@/content/contact";
import { idleEnquiry, type EnquiryField } from "@/lib/enquiry/schema";

const counted: EnquiryField[] = [
  "buyer",
  "name",
  "company",
  "phone",
  "email",
  "quantity",
  "destination",
  "requirements",
];

type Props = {
  onProgress: (progress: number) => void;
  onRestart: () => void;
};

export function EnquiryForm({ onProgress, onRestart }: Props) {
  const [state, action, pending] = useActionState(sendEnquiry, idleEnquiry);
  const form = useRef<HTMLFormElement>(null);
  const done = useRef<HTMLHeadingElement>(null);
  /** Fields changed since the last answer. Their old error no longer applies. */
  const [edited, setEdited] = useState<ReadonlySet<string>>(new Set());

  const report = () => {
    if (!form.current) return;
    const data = new FormData(form.current);
    const filled = counted.filter((name) => String(data.get(name) ?? "").trim() !== "").length;
    onProgress(filled / counted.length);
  };

  // Take people to what needs them next: the first mistake, or the confirmation.
  useEffect(() => {
    if (state.status === "invalid") {
      form.current?.querySelector<HTMLElement>("[aria-invalid=true], [data-invalid=true]")?.focus();
    }
    if (state.status === "sent") {
      onProgress(1);
      done.current?.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when a new answer arrives
  }, [state]);

  // Sent by hand so React does not clear the fields when something needs fixing.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setEdited(new Set());
    startTransition(() => action(data));
  };

  const input = (event: FormEvent<HTMLFormElement>) => {
    const { name } = event.target as HTMLInputElement;
    if (state.errors[name as EnquiryField] && !edited.has(name)) {
      setEdited(new Set(edited).add(name));
    }
    report();
  };

  if (state.status === "sent") {
    return (
      <div className="rounded-3xl bg-leaf-900 p-7 text-paper sm:p-12">
        <h2 ref={done} tabIndex={-1} className="text-title type-display outline-none">
          Thank you. We have your enquiry.
        </h2>
        <p className="mt-6 max-w-[42ch] text-lead text-leaf-200">
          Our team will go through your quantity and destination, then get in touch on the number
          you gave us.
        </p>
        <Button type="button" tone="paper" onClick={onRestart} className="mt-9">
          Send another enquiry
        </Button>
      </div>
    );
  }

  const errors = Object.fromEntries(
    Object.entries(state.errors).filter(([name]) => !edited.has(name)),
  ) as typeof state.errors;

  return (
    <form
      ref={form}
      action={action}
      onSubmit={submit}
      onInput={input}
      noValidate
      className="grid gap-6 rounded-3xl bg-paper p-5 sm:grid-cols-2 sm:p-9"
    >
      <fieldset className="sm:col-span-2" aria-describedby={errors.buyer && "buyer-error"}>
        <legend className="mb-2 font-semibold">I am a</legend>
        <Suspense fallback={<BuyerOptions />}>
          <BuyerFromLink onReady={report} invalid={Boolean(errors.buyer)} />
        </Suspense>
        <FieldError id="buyer-error" message={errors.buyer} />
      </fieldset>

      <TextField name="name" label="Your name" autoComplete="name" error={errors.name} />
      <TextField
        name="company"
        label="Business name"
        autoComplete="organization"
        optional
        error={errors.company}
      />
      <TextField
        name="phone"
        label="Phone or WhatsApp"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        error={errors.phone}
      />
      <TextField
        name="email"
        label="Email"
        type="email"
        autoComplete="email"
        optional
        error={errors.email}
      />
      <TextField
        name="quantity"
        label="Quantity"
        placeholder="For example, 10 tonnes"
        error={errors.quantity}
      />
      <TextField
        name="destination"
        label="Destination"
        placeholder="City or mandi"
        error={errors.destination}
      />
      <TextArea
        name="requirements"
        label="Delivery requirements"
        placeholder="Dates, packing or anything else we should plan for"
        optional
        error={errors.requirements}
        className="sm:col-span-2"
      />

      <div aria-hidden className="absolute -left-[999rem]">
        <label>
          Leave this empty
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div className="flex flex-col gap-4 sm:col-span-2 sm:flex-row sm:items-center">
        <Button type="submit" disabled={pending} className="shrink-0">
          {pending ? "Sending…" : "Send enquiry"}
        </Button>
        <p role="status" className="font-medium text-label">
          {state.status === "failed" &&
            "Your enquiry could not be sent. Nothing was lost, so please try again in a minute."}
        </p>
      </div>
    </form>
  );
}

/** Someone who picked "Distributor" on the last page arrives with it already chosen. */
function BuyerFromLink({ onReady, invalid }: { onReady: () => void; invalid: boolean }) {
  const chosen = useSearchParams().get("buyer") ?? undefined;

  useEffect(() => {
    if (chosen) onReady();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per link
  }, [chosen]);

  return <BuyerOptions key={chosen} chosen={chosen} invalid={invalid} />;
}

function BuyerOptions({ chosen, invalid }: { chosen?: string; invalid?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2.5">
      {buyerTypes.map(({ value, label }) => (
        <label
          key={value}
          className="relative flex min-h-12 cursor-pointer items-center rounded-full bg-mist px-5 font-medium inset-ring-2 inset-ring-transparent transition-colors duration-200 hover:inset-ring-leaf-200 has-checked:bg-leaf-900 has-checked:text-paper has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-kinnow"
        >
          <input
            type="radio"
            name="buyer"
            value={value}
            defaultChecked={value === chosen}
            data-invalid={invalid || undefined}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
          {label}
        </label>
      ))}
    </div>
  );
}
