import type { MetadataRoute } from "next";
import { nav, site } from "@/content/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return nav.map(({ href }) => ({ url: new URL(href, site.url).href }));
}
