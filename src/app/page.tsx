import { Anatomy } from "@/components/sections/home/Anatomy";
import { Bulk } from "@/components/sections/home/Bulk";
import { Hero } from "@/components/sections/home/Hero";
import { Manifesto } from "@/components/sections/home/Manifesto";
import { Next } from "@/components/sections/home/Next";
import { Year } from "@/components/sections/home/Year";

export default function HomePage() {
  return (
    <>
      <Hero />
      <Manifesto />
      <Year />
      <Anatomy />
      <Bulk />
      <Next />
    </>
  );
}
