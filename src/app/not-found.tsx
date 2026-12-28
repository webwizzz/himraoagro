import { PageTransition } from "@/components/layout/PageTransition";
import { ButtonLink } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <PageTransition>
      <section className="shell flex min-h-[80svh] flex-col items-start justify-center pt-32 pb-20 max-md:items-center max-md:text-center">
        <h1 className="max-w-[14ch] text-display type-display">Nothing grows here.</h1>
        <p className="mt-6 max-w-[40ch] text-lead text-leaf-950/80">
          The page you were looking for has moved or never existed.
        </p>
        <ButtonLink href="/" className="mt-9">
          Back to the home page
        </ButtonLink>
      </section>
    </PageTransition>
  );
}
