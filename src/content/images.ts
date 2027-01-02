/**
 * Every photo on the site, in one place. All were taken on the farm, except the
 * stock group: free Unsplash photos, standing in until the farm has its own
 * photos of picking, grading, sorting, packing and the mandi.
 *
 * To replace one, save the new photo over the file of the same name in
 * src/assets/images and update its alt text here. Next.js makes the smaller
 * sizes itself, so save photos as WebP about 1600px wide.
 */
import type { StaticImageData } from "next/image";
import colonelOrchard from "@/assets/images/colonel-orchard.webp";
import colonelPath from "@/assets/images/colonel-path.webp";
import colonelPole from "@/assets/images/colonel-pole.webp";
import colonelReach from "@/assets/images/colonel-reach.webp";
import crates from "@/assets/images/crates.webp";
import farmRows from "@/assets/images/farm-rows.webp";
import filmGrowing from "@/assets/images/film-growing.webp";
import filmRipe from "@/assets/images/film-ripe.webp";
import filmTending from "@/assets/images/film-tending.webp";
import grading from "@/assets/images/grading.webp";
import greenHand from "@/assets/images/green-hand.webp";
import greenTree from "@/assets/images/green-tree.webp";
import heroBranches from "@/assets/images/hero-branches.webp";
import heroOrchard from "@/assets/images/hero-orchard.webp";
import kinnowBranch from "@/assets/images/kinnow-branch.webp";
import kinnowCluster from "@/assets/images/kinnow-cluster.webp";
import kinnowEven from "@/assets/images/kinnow-even.webp";
import kinnowLaden from "@/assets/images/kinnow-laden.webp";
import kinnowLeaves from "@/assets/images/kinnow-leaves.webp";
import kinnowLow from "@/assets/images/kinnow-low.webp";
import kinnowRipe from "@/assets/images/kinnow-ripe.webp";
import kinnowRow from "@/assets/images/kinnow-row.webp";
import kinnowShade from "@/assets/images/kinnow-shade.webp";
import kinnowWide from "@/assets/images/kinnow-wide.webp";
import mandi from "@/assets/images/mandi.webp";
import packing from "@/assets/images/packing.webp";
import picking from "@/assets/images/picking.webp";
import sorting from "@/assets/images/sorting.webp";

export type Photo = { src: StaticImageData; alt: string };

const photo = (src: StaticImageData, alt: string): Photo => ({ src, alt });

export const photos = {
  // The opening. heroBranches is heroOrchard with everything above the leaves cut away.
  heroOrchard: photo(heroOrchard, "Kinnow trees on the farm, heavy with ripe fruit"),
  heroBranches: photo(heroBranches, ""),

  // The fruit
  greenHand: photo(greenHand, "A hand holding a bunch of young green kinnow on the branch"),
  greenTree: photo(greenTree, "Green kinnow growing among the leaves"),
  kinnowBranch: photo(kinnowBranch, "Ripe kinnow half hidden by the leaves of the tree"),
  kinnowCluster: photo(kinnowCluster, "Five large ripe kinnow hanging together on a branch"),
  kinnowEven: photo(kinnowEven, "Ripe kinnow of an even size along one branch"),
  kinnowLaden: photo(kinnowLaden, "A kinnow tree loaded with ripe fruit from top to bottom"),
  kinnowLeaves: photo(kinnowLeaves, "Ripe kinnow across the crown of a tree"),
  kinnowLow: photo(kinnowLow, "Ripe kinnow hanging close to the ground under a tree"),
  kinnowRipe: photo(kinnowRipe, "Ripe kinnow in the sun, seen close up"),
  kinnowRow: photo(kinnowRow, "Low branches lined with ripe orange kinnow"),
  kinnowShade: photo(kinnowShade, "Ripe kinnow on a shaded tree"),
  kinnowWide: photo(kinnowWide, "Clusters of ripe kinnow among dark green leaves"),

  // Colonel Jagdish Kumar Rao on the farm
  colonelOrchard: photo(
    colonelOrchard,
    "Colonel Jagdish Kumar Rao beside a kinnow tree full of ripe fruit",
  ),
  colonelPath: photo(
    colonelPath,
    "Colonel Jagdish Kumar Rao standing with folded arms between rows of kinnow trees",
  ),
  colonelPole: photo(
    colonelPole,
    "Colonel Jagdish Kumar Rao in front of a kinnow tree ready for harvest",
  ),
  colonelReach: photo(
    colonelReach,
    "Colonel Jagdish Kumar Rao with a hand on a branch of ripening kinnow",
  ),
  farmRows: photo(farmRows, "Colonel Jagdish Kumar Rao walking between rows of kinnow trees"),

  // Stock
  crates: photo(crates, "Plastic crates filled with oranges"),
  grading: photo(grading, "Fruit moving in lanes along a grading line"),
  mandi: photo(mandi, "A fruit seller beside a cart stacked with oranges at a market in India"),
  packing: photo(packing, "Open cardboard cartons ready for packing"),
  picking: photo(picking, "A hand picking a ripe citrus fruit from the branch"),
  sorting: photo(sorting, "A worker sorting fruit into orange and green crates"),

  // First frames of the clips in public/film
  filmGrowing: photo(filmGrowing, "Green kinnow hanging in bunches from a tree"),
  filmRipe: photo(filmRipe, "Ripe kinnow hanging from the branches in the sun"),
  filmTending: photo(filmTending, "Colonel Jagdish Kumar Rao reaching up to fruit on a tree"),
} as const;
