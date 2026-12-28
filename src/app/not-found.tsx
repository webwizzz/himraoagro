import type { Metadata } from "next";
import { NotFoundScene } from "@/components/sections/NotFoundScene";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return <NotFoundScene />;
}
