/**
 * Every photo on the site, in one place.
 *
 * The first group was taken on the farm. The rest are free stock photos from
 * Unsplash, standing in until the farm has more of its own. To replace one, save the new photo over the file of the same name in
 * src/assets/images and update its alt text here.
 */
import type { StaticImageData } from "next/image";
import branchTall from "@/assets/images/branch-tall.jpg";
import branchWide from "@/assets/images/branch-wide.jpg";
import colonelOrchard from "@/assets/images/colonel-orchard.jpg";
import crates from "@/assets/images/crates.jpg";
import dawnField from "@/assets/images/dawn-field.jpg";
import farmRows from "@/assets/images/farm-rows.jpg";
import farmTrack from "@/assets/images/farm-track.jpg";
import farmTree from "@/assets/images/farm-tree.jpg";
import fogTree from "@/assets/images/fog-tree.jpg";
import fruitDew from "@/assets/images/fruit-dew.jpg";
import grading from "@/assets/images/grading.jpg";
import hands from "@/assets/images/hands.jpg";
import mandi from "@/assets/images/mandi.jpg";
import orchardEvening from "@/assets/images/orchard-evening.jpg";
import orchardFloor from "@/assets/images/orchard-floor.jpg";
import orchardFruit from "@/assets/images/orchard-fruit.jpg";
import orchardRows from "@/assets/images/orchard-rows.jpg";
import packing from "@/assets/images/packing.jpg";
import picking from "@/assets/images/picking.jpg";
import sorting from "@/assets/images/sorting.jpg";
import sunset from "@/assets/images/sunset.jpg";

export type Photo = { src: StaticImageData; alt: string };

const photo = (src: StaticImageData, alt: string): Photo => ({ src, alt });

export const photos = {
  // From the farm
  colonelOrchard: photo(
    colonelOrchard,
    "Colonel Jagdish Kumar Rao beside a kinnow tree full of ripe fruit",
  ),
  farmRows: photo(farmRows, "Colonel Jagdish Kumar Rao walking between rows of kinnow trees"),
  farmTree: photo(farmTree, "Colonel Jagdish Kumar Rao reaching into a fruiting kinnow tree"),

  // Stock
  branchTall: photo(branchTall, "Orange citrus fruit among dark green leaves"),
  branchWide: photo(branchWide, "Ripe citrus fruit hanging from a branch after rain"),
  crates: photo(crates, "Plastic crates filled with oranges"),
  dawnField: photo(dawnField, "Sunrise over a field of yellow flowers in light fog"),
  farmTrack: photo(farmTrack, "A track through green farmland in hazy morning light"),
  fogTree: photo(fogTree, "A lone tree in a foggy field at sunrise"),
  fruitDew: photo(fruitDew, "A citrus fruit covered in water drops on the tree"),
  grading: photo(grading, "Fruit moving in lanes along a grading line"),
  hands: photo(hands, "Two hands holding freshly picked citrus fruit"),
  mandi: photo(mandi, "A fruit seller beside a cart stacked with oranges at a market in India"),
  orchardEvening: photo(orchardEvening, "Citrus trees carrying fruit under a pale evening sky"),
  orchardFloor: photo(orchardFloor, "Open ground between citrus trees in an orchard"),
  orchardFruit: photo(orchardFruit, "Ripe citrus fruit across the trees of an orchard"),
  orchardRows: photo(orchardRows, "Long rows of citrus trees under a blue sky"),
  packing: photo(packing, "Open cardboard cartons ready for packing"),
  picking: photo(picking, "A hand picking a ripe citrus fruit from the branch"),
  sorting: photo(sorting, "A worker sorting fruit into orange and green crates"),
  sunset: photo(sunset, "A low orange sun over misty fields"),
} as const;
