import { SectionHeading } from "@/components/ui/SectionHeading";
import { values } from "@/content/about";

export function Values() {
  return (
    <section className="bg-kinnow section-space">
      <div className="shell grid gap-14 lg:grid-cols-12">
        <SectionHeading
          label={values.label}
          title={values.title}
          className="lg:col-span-6 [&>p]:text-leaf-950 [&>p>span]:bg-leaf-950"
          body={values.body}
        />
        <dl className="lg:col-span-6">
          {values.items.map((item) => (
            <div
              key={item.title}
              className="phone-center grid gap-1 border-t-2 border-leaf-950/20 py-6 last:border-b-2 md:grid-cols-[1fr_1.2fr] md:items-baseline md:gap-6"
            >
              <dt className="text-3xl leading-tight type-display sm:text-4xl">{item.title}</dt>
              <dd className="text-lead">{item.body}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
