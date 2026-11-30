/** Builds shop URLs from filter values (shared by server and client components). */
export type ShopParams = {
  category?: string;
  size?: string[];
  eu?: number[];
  min?: number;
  max?: number;
  condition?: string[];
  sale?: boolean;
  sort?: string;
  q?: string;
  page?: number;
};

export function shopSearch(p: ShopParams): string {
  const s = new URLSearchParams();
  if (p.q) s.set("q", p.q);
  if (p.category) s.set("category", p.category);
  if (p.size?.length) s.set("size", p.size.join(","));
  if (p.eu?.length) s.set("eu", p.eu.join(","));
  if (p.min !== undefined) s.set("min", String(p.min));
  if (p.max !== undefined) s.set("max", String(p.max));
  if (p.condition?.length) s.set("condition", p.condition.join(","));
  if (p.sale) s.set("sale", "1");
  if (p.sort && p.sort !== "newest") s.set("sort", p.sort);
  if (p.page && p.page > 1) s.set("page", String(p.page));
  const str = s.toString();
  return str ? `?${str}` : "";
}
