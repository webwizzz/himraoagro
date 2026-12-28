"use client";

import { useSearchParams } from "next/navigation";
import {
  startTransition,
  Suspense,
  useActionState,
  useEffect,
  useRef,
  useState,
} from "react";
import { sendEnquiry } from "@/app/contact/actions";
import { Button } from "@/components/ui/Button";
import { SelectField, TextArea, TextField } from "@/components/ui/Field";
import { quantities, topics } from "@/content/contact";
import type { EnquiryField, EnquiryState } from "@/lib/enquiry/schema";
import { gsap, motion } from "@/lib/gsap";
import { director } from "@/stage/director";

const required = ["name", "phone", "quantity"];

/** The kinnow beside the form ripens as the required fields are filled in. */
function ripen(form: HTMLFormElement) {
  const data = new FormData(form);
  const filled = required.filter((name) => String(data.get(name) ?? "").trim()).length;
  const ripe = 0.08 + (filled / required.length) * 0.92;
  if (ripe > (director.overrides.ripe ?? 1)) director.twirl();
  director.overrides.ripe = ripe;
}

/** Thanks for the enquiry: the ripe fruit drops its stem and opens up. */
function openUp() {
  const pose = { ripe: 1, leaves: 1, open: 0, explode: 0, rotX: 0.3 };
  const end = { leaves: 0, open: 1, explode: 0.35, rotX: 0.75 };
  director.overrides = pose;
  if (window.matchMedia(motion.reduced).matches) return void Object.assign(pose, end);
  director.twirl();
  gsap
    .timeline({ defaults: { ease: "power2.inOut" } })
    .to(pose, { leaves: end.leaves, duration: 0.9 }, 0.2)
    .to(pose, { open: end.open, rotX: end.rotX, duration: 2.2 }, 0.9)
    .to(pose, { explode: end.explode, duration: 1.4 }, 2.2);
}

function TopicField({ initial, error }: { initial?: string; error?: string }) {
  const asked = useSearchParams().get("topic");
  const fromLink = topics.find((t) => t.value === asked)?.value;
  return (
    <SelectField
      name="topic"
      label="What is this about?"
      options={topics}
      defaultValue={initial || fromLink || topics[0].value}
      error={error}
    />
  );
}

export function EnquiryForm() {
  const form = useRef<HTMLFormElement>(null);
  const done = useRef<HTMLHeadingElement>(null);
  const [state, action, pending] = useActionState<EnquiryState, FormData>(sendEnquiry, {
    status: "idle",
  });
  const { values = {} } = state;
  // An error goes away as soon as its field is edited, and may return on submit.
  const [edited, setEdited] = useState<EnquiryField[]>([]);
  const errors = Object.fromEntries(
    Object.entries(state.errors ?? {}).filter(
      ([field]) => !edited.includes(field as EnquiryField),
    ),
  ) as NonNullable<EnquiryState["errors"]>;

  useEffect(() => {
    if (form.current) ripen(form.current);
    return () => {
      director.overrides = {};
    };
  }, []);

  useEffect(() => {
    if (state.status === "sent") {
      openUp();
      done.current?.focus();
    } else if (state.status === "invalid") {
      form.current?.querySelector<HTMLElement>("[aria-invalid]")?.focus();
    }
  }, [state]);

  if (state.status === "sent") {
    return (
      <div role="status" className="flex min-h-[50svh] flex-col justify-center">
        <h2 ref={done} tabIndex={-1} className="display text-title outline-none">
          Enquiry sent.
        </h2>
        <p className="mt-6 max-w-[24em] text-lede">
          We have your details and will come back to you with a rate.
        </p>
      </div>
    );
  }

  return (
    <form
      ref={form}
      action={action}
      onInput={(e) => {
        ripen(e.currentTarget);
        const { name } = e.target as HTMLInputElement;
        setEdited((fields) => [...fields, name as EnquiryField]);
      }}
      // Submitting by hand keeps React from clearing the fields on an error.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        setEdited([]);
        startTransition(() => action(data));
      }}
      className="grid gap-x-8 gap-y-3 sm:grid-cols-2"
    >
      <Suspense
        fallback={
          <SelectField name="topic" label="What is this about?" options={topics} />
        }
      >
        <TopicField initial={values.topic} error={errors.topic} />
      </Suspense>
      <SelectField
        name="quantity"
        label="How much do you need?"
        placeholder="Choose a range"
        options={quantities}
        defaultValue={values.quantity}
        error={errors.quantity}
      />
      <TextField
        name="name"
        label="Your name"
        autoComplete="name"
        defaultValue={values.name}
        error={errors.name}
      />
      <TextField
        name="company"
        label="Company or mandi"
        autoComplete="organization"
        optional
        defaultValue={values.company}
        error={errors.company}
      />
      <TextField
        name="phone"
        label="Phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        defaultValue={values.phone}
        error={errors.phone}
      />
      <TextField
        name="email"
        label="Email"
        type="email"
        autoComplete="email"
        optional
        defaultValue={values.email}
        error={errors.email}
      />
      <TextField
        name="city"
        label="Delivery city"
        autoComplete="address-level2"
        optional
        wrap="sm:col-span-2"
        defaultValue={values.city}
        error={errors.city}
      />
      <TextArea
        name="message"
        label="Dates, sizing or anything else"
        optional
        wrap="sm:col-span-2"
        defaultValue={values.message}
        error={errors.message}
      />
      <div aria-hidden className="absolute -left-[999rem]">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-3 sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Sending" : "Send enquiry"}
        </Button>
        <p role="alert" className="text-lg font-medium text-[#8f2500]">
          {!pending && state.message}
        </p>
      </div>
    </form>
  );
}
