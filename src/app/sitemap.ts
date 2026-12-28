import type { MetadataRoute } from "next";
import { nav, site } from "@/content/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", ...nav.map((item) => item.href)].map((path) => ({
    url: new URL(path, site.url).toString(),
  }));
}
