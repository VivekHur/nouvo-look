import { formatRs } from "@/lib/money";

type Props = {
  pricing: { originalPrice: number; finalPrice: number; onSale: boolean };
  locale: string;
  size?: "sm" | "lg";
  wasLabel?: string;
};

/** Current price, with the original crossed out when discounted. */
export function Price({ pricing, locale, size = "sm", wasLabel }: Props) {
  const big = size === "lg";
  if (!pricing.onSale) {
    return <span className={big ? "text-2xl font-medium" : "font-medium"}>{formatRs(pricing.originalPrice, locale)}</span>;
  }
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2">
      <span className={`${big ? "text-2xl" : ""} font-medium text-rose-700`}>{formatRs(pricing.finalPrice, locale)}</span>
      <s className={`${big ? "text-base" : "text-xs"} text-muted`} aria-label={wasLabel}>
        {formatRs(pricing.originalPrice, locale)}
      </s>
    </span>
  );
}
