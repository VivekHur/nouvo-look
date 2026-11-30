/**
 * Default categories and sample products (with generated placeholder photos).
 * Uses the real services, so sample data follows the same rules as admin edits.
 */
import sharp from "sharp";
import { prisma } from "../src/server/db";
import { createCategory } from "../src/server/services/categories";
import { addProductPhoto, createProduct } from "../src/server/services/products";
import { publishProduct, sellProduct } from "../src/server/services/inventory";
import { createBatch, createDraftFromPhoto } from "../src/server/services/batches";

type Cat = { slug: string; nameEn: string; nameFr: string; measurementFields: string[] };

const CATEGORIES: Cat[] = [
  { slug: "dresses", nameEn: "Dresses", nameFr: "Robes", measurementFields: ["bust", "waist", "hips", "length"] },
  { slug: "tops", nameEn: "Tops", nameFr: "Hauts", measurementFields: ["bust", "length", "shoulders", "sleeve"] },
  { slug: "skirts", nameEn: "Skirts", nameFr: "Jupes", measurementFields: ["waist", "hips", "length"] },
  { slug: "jeans", nameEn: "Jeans", nameFr: "Jeans", measurementFields: ["waist", "hips", "inseam", "length"] },
  { slug: "trousers", nameEn: "Trousers", nameFr: "Pantalons", measurementFields: ["waist", "hips", "inseam", "length"] },
  { slug: "jackets", nameEn: "Jackets", nameFr: "Vestes", measurementFields: ["bust", "shoulders", "sleeve", "length"] },
  { slug: "accessories", nameEn: "Accessories", nameFr: "Accessoires", measurementFields: [] },
];

export async function seedCategories() {
  if ((await prisma.category.count()) > 0) return;
  for (const [i, c] of CATEGORIES.entries()) {
    await createCategory({ nameEn: c.nameEn, nameFr: c.nameFr, sortOrder: (i + 1) * 10, active: true, measurementFields: c.measurementFields as never });
  }
  console.log(`[seed] Added ${CATEGORIES.length} default categories`);
}

// Simple garment silhouettes for placeholder photos.
const SHAPES: Record<string, string> = {
  dresses: "M520 260 h160 l40 120 l140 760 h-560 l140 -760 z",
  tops: "M440 380 l120 -80 h80 l120 80 l140 160 l-90 70 l-70 -80 v420 h-320 v-420 l-70 80 l-90 -70 z",
  skirts: "M460 420 h280 l160 640 h-600 z",
  jeans: "M450 300 h300 l40 860 h-150 l-40 -620 l-40 620 h-150 z",
  trousers: "M450 300 h300 l60 860 h-160 l-50 -600 l-50 600 h-160 z",
  jackets: "M430 330 l110 -60 l60 120 l60 -120 l110 60 l120 200 v560 h-580 v-560 z",
  accessories: "M420 560 h360 l40 440 h-440 z M500 560 q100 -260 200 0 h-40 q-60 -170 -120 0 z",
};

async function placeholderPhoto(category: string, bg: string, variant = 0): Promise<Buffer> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1600">
    <rect width="1200" height="1600" fill="${bg}"/>
    <circle cx="${300 + variant * 400}" cy="${1350 - variant * 200}" r="260" fill="#ffffff" opacity="0.25"/>
    <path d="${SHAPES[category]}" fill="#ffffff" opacity="0.75"/>
  </svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 85 }).toBuffer();
}

type Sample = {
  cat: string;
  titleEn: string;
  titleFr?: string;
  descriptionEn: string;
  descriptionFr?: string;
  brand?: string;
  letterSizes?: ("XS" | "S" | "M" | "L" | "XL")[];
  euSizes?: number[];
  sizeNotes?: string;
  measurements?: Record<string, number>;
  condition: "NEW_WITH_TAGS" | "LIKE_NEW" | "GOOD" | "FAIR";
  price: number;
  discount?: { type: "SALE_PRICE" | "PERCENT"; value: number };
  colors: string[];
  sold?: boolean;
};

const SAMPLES: Sample[] = [
  { cat: "dresses", titleEn: "Floral wrap midi dress", titleFr: "Robe portefeuille fleurie", descriptionEn: "Flowing wrap dress with a soft floral print. Ties at the waist.", descriptionFr: "Robe portefeuille fluide à imprimé floral. Se noue à la taille.", brand: "Zara", letterSizes: ["M"], euSizes: [38], measurements: { bust: 90, waist: 72, hips: 98, length: 115 }, condition: "LIKE_NEW", price: 650, colors: ["#f2d7d5", "#f7e6e4"] },
  { cat: "dresses", titleEn: "Black slip dress", titleFr: "Robe nuisette noire", descriptionEn: "Satin-feel slip dress with adjustable straps.", brand: "Mango", letterSizes: ["S", "M"], euSizes: [36, 38], sizeNotes: "Stretchy, fits S and M", measurements: { bust: 84, length: 95 }, condition: "GOOD", price: 450, discount: { type: "PERCENT", value: 20 }, colors: ["#d9d4d6"] },
  { cat: "dresses", titleEn: "Linen summer dress", descriptionEn: "Breathable linen, perfect for hot days. Side pockets.", letterSizes: ["L"], euSizes: [42], measurements: { bust: 100, waist: 84, length: 105 }, condition: "GOOD", price: 500, colors: ["#efe6d2"], sold: true },
  { cat: "tops", titleEn: "White broderie blouse", titleFr: "Blouse brodée blanche", descriptionEn: "Cotton blouse with broderie anglaise details.", brand: "H&M", letterSizes: ["S"], euSizes: [36], measurements: { bust: 88, length: 60 }, condition: "LIKE_NEW", price: 300, colors: ["#eef0f2"] },
  { cat: "tops", titleEn: "Striped Breton top", titleFr: "Marinière rayée", descriptionEn: "Classic navy and white stripes, long sleeves.", brand: "Petit Bateau", letterSizes: ["M"], measurements: { bust: 94, length: 62, sleeve: 58 }, condition: "GOOD", price: 350, discount: { type: "SALE_PRICE", value: 250 }, colors: ["#d5dcea"] },
  { cat: "tops", titleEn: "Silk camisole", descriptionEn: "Champagne silk camisole, lightly worn.", letterSizes: ["XS"], euSizes: [34], sizeNotes: "Fits small", condition: "FAIR", price: 200, colors: ["#f3e7d3"] },
  { cat: "skirts", titleEn: "Pleated midi skirt", titleFr: "Jupe midi plissée", descriptionEn: "Dusty pink pleated skirt with elastic waist.", letterSizes: ["M", "L"], euSizes: [40], measurements: { waist: 72, length: 80 }, condition: "NEW_WITH_TAGS", price: 550, colors: ["#ecc9c7"] },
  { cat: "skirts", titleEn: "Denim mini skirt", descriptionEn: "Mid-blue denim mini with raw hem.", brand: "Levi's", euSizes: [38], measurements: { waist: 74, hips: 96, length: 42 }, condition: "GOOD", price: 400, colors: ["#c9d6e8"] },
  { cat: "jeans", titleEn: "High-waist straight jeans", titleFr: "Jean droit taille haute", descriptionEn: "Rigid denim, straight leg, light wash.", brand: "Levi's", letterSizes: ["S"], euSizes: [36], measurements: { waist: 68, hips: 92, inseam: 76, length: 104 }, condition: "LIKE_NEW", price: 800, discount: { type: "PERCENT", value: 15 }, colors: ["#bfcfe3"] },
  { cat: "jeans", titleEn: "Black skinny jeans", descriptionEn: "Stretchy black skinny jeans.", letterSizes: ["L"], euSizes: [42], sizeNotes: "Very stretchy", measurements: { waist: 80, inseam: 78 }, condition: "GOOD", price: 450, colors: ["#d3d3d8"] },
  { cat: "trousers", titleEn: "Wide-leg linen trousers", titleFr: "Pantalon large en lin", descriptionEn: "Sand-coloured wide-leg trousers with drawstring.", letterSizes: ["M"], euSizes: [38, 40], measurements: { waist: 72, hips: 100, inseam: 74, length: 102 }, condition: "LIKE_NEW", price: 600, colors: ["#ecdfc8"] },
  { cat: "jackets", titleEn: "Oversized denim jacket", titleFr: "Veste en jean oversize", descriptionEn: "Classic denim jacket with an oversized fit.", brand: "Pull&Bear", letterSizes: ["M"], sizeNotes: "Oversized, fits up to L", measurements: { bust: 112, shoulders: 50, sleeve: 60, length: 66 }, condition: "GOOD", price: 900, colors: ["#c2d1e6"] },
  { cat: "accessories", titleEn: "Woven straw bag", titleFr: "Sac en paille tressée", descriptionEn: "Handwoven straw tote, ideal for the beach.", letterSizes: ["M"], sizeNotes: "One size, 35 × 30 cm", condition: "LIKE_NEW", price: 350, colors: ["#f0e0c0"] },
];

export async function seedSampleProducts() {
  if ((await prisma.product.count()) > 0) return;
  const cats = Object.fromEntries((await prisma.category.findMany()).map((c) => [c.slug, c.id]));

  let made = 0;
  for (const s of SAMPLES) {
    if (!cats[s.cat]) continue;
    const p = await createProduct({
      titleEn: s.titleEn,
      titleFr: s.titleFr ?? null,
      descriptionEn: s.descriptionEn,
      descriptionFr: s.descriptionFr ?? null,
      categoryId: cats[s.cat],
      batchId: null,
      brand: s.brand ?? null,
      letterSizes: s.letterSizes ?? [],
      euSizes: (s.euSizes ?? []) as never,
      sizeNotes: s.sizeNotes ?? null,
      measurements: s.measurements ?? {},
      condition: s.condition,
      price: s.price,
      discountType: s.discount?.type ?? "NONE",
      discountValue: s.discount?.value ?? null,
      discountStartsAt: null,
      discountEndsAt: null,
    });
    for (const [i, color] of s.colors.entries()) await addProductPhoto(p.id, await placeholderPhoto(s.cat, color, i));
    await publishProduct(p.id);
    if (s.sold) {
      await sellProduct(p.id, { customerName: "Sample customer", phone: null, email: null, paymentMethod: "CASH", deliveryFee: 0, notes: "Sample offline sale" });
    }
    made++;
  }

  // A batch with draft items, as if photos were just bulk-uploaded.
  if (cats.tops) {
    const batch = await createBatch({
      name: "December drop",
      notes: "Sample batch",
      defaultCategoryId: cats.tops,
      defaultLetterSizes: ["S"],
      defaultEuSizes: [],
      defaultPrice: 300,
      defaultDiscountType: null,
      defaultDiscountValue: null,
      defaultDiscountStartsAt: null,
      defaultDiscountEndsAt: null,
    });
    for (const [i, color] of ["#e3d3ec", "#d8e8c4", "#f6dcc8"].entries()) {
      await createDraftFromPhoto(batch.id, await placeholderPhoto("tops", color, i % 2));
    }
  }
  console.log(`[seed] Added ${made} sample products and a sample batch with 3 drafts`);
}
