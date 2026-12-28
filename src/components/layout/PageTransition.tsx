import { ViewTransition, type ReactNode } from "react";

/** Wrap each page's content in this. The motion itself is in globals.css. */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="page-in" exit="page-out" default="none">
      <main id="content" className="bg-mist">
        {children}
      </main>
    </ViewTransition>
  );
}
