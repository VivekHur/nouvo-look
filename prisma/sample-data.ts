/**
 * Default categories and sample products (with free stock photos from prisma/sample-photos).
 * Uses the real services, so sample data follows the same rules as admin edits.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { prisma } from "../src/server/db";
import { createCategory } from "../src/server/services/categories";
import { addProductPhoto, createProduct, deleteProduct } from "../src/server/services/products";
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
  /** File in prisma/sample-photos (free Unsplash photos, see CREDITS.md). */
  photo: string;
  /** Placeholder background if the photo file is missing. */
  color: string;
  sold?: boolean;
};

const SAMPLES: Sample[] = [
  { cat: "dresses", titleEn: "White lace midi dress", titleFr: "Robe midi en dentelle blanche", descriptionEn: "Floral lace bodice with a soft tulle skirt. Lovely for a wedding guest look or a special dinner.", descriptionFr: "Corsage en dentelle fleurie et jupe en tulle légère. Parfaite pour un mariage ou un dîner chic.", letterSizes: ["S"], euSizes: [36], measurements: { bust: 84, waist: 68, length: 112 }, condition: "LIKE_NEW", price: 1200, photo: "dress-white-lace.jpg", color: "#efe6d2" },
  { cat: "dresses", titleEn: "Emerald ruffle maxi dress", titleFr: "Robe longue émeraude à volants", descriptionEn: "Flowing maxi dress with a ruffled neckline. A deep green that glows in the sun.", descriptionFr: "Robe longue fluide à encolure volantée. Un vert profond qui illumine au soleil.", letterSizes: ["M"], euSizes: [38], measurements: { bust: 90, waist: 74, length: 140 }, condition: "GOOD", price: 750, discount: { type: "PERCENT", value: 20 }, photo: "dress-emerald-ruffle.jpg", color: "#d5e3d8" },
  { cat: "dresses", titleEn: "Boho print summer dress", titleFr: "Robe d'été imprimé bohème", descriptionEn: "Light, airy dress with a geometric boho print and thin straps.", descriptionFr: "Robe légère à imprimé bohème géométrique et fines bretelles.", letterSizes: ["L"], euSizes: [42], measurements: { bust: 100, waist: 84, length: 105 }, condition: "GOOD", price: 550, photo: "dress-boho-print.jpg", color: "#e8d6cf", sold: true },
  { cat: "tops", titleEn: "White cotton tee", titleFr: "T-shirt blanc en coton", descriptionEn: "Soft, thick cotton tee with a relaxed fit. Never worn.", descriptionFr: "T-shirt en coton épais et doux, coupe décontractée. Jamais porté.", letterSizes: ["M"], measurements: { bust: 100, length: 66 }, condition: "NEW_WITH_TAGS", price: 200, photo: "top-white-tee.jpg", color: "#eef0f2" },
  { cat: "tops", titleEn: "Black sleeveless top", titleFr: "Top noir sans manches", descriptionEn: "Minimal sleeveless top with an asymmetric neckline and back zip.", descriptionFr: "Top minimaliste sans manches, encolure asymétrique et zip au dos.", letterSizes: ["S"], euSizes: [36], measurements: { bust: 86, length: 58 }, condition: "LIKE_NEW", price: 300, discount: { type: "SALE_PRICE", value: 220 }, photo: "top-black-sleeveless.jpg", color: "#d9d4d6" },
  { cat: "tops", titleEn: "Mustard chunky knit cardigan", titleFr: "Gilet en grosse maille moutarde", descriptionEn: "Cosy chunky-knit cardigan with big buttons. Slightly oversized.", descriptionFr: "Gilet douillet en grosse maille, gros boutons. Légèrement oversize.", letterSizes: ["M", "L"], sizeNotes: "Oversized, fits M and L", measurements: { bust: 112, length: 64, sleeve: 56 }, condition: "GOOD", price: 450, photo: "top-mustard-cardigan.jpg", color: "#f0e0c0" },
  { cat: "skirts", titleEn: "Chocolate tulle midi skirt", titleFr: "Jupe midi en tulle chocolat", descriptionEn: "Layered tulle skirt in a warm chocolate brown, with an elastic waist.", descriptionFr: "Jupe en tulle superposé brun chocolat, taille élastique.", letterSizes: ["S"], euSizes: [36], measurements: { waist: 66, length: 72 }, condition: "LIKE_NEW", price: 400, photo: "skirt-brown-tulle.jpg", color: "#e6d5c8" },
  { cat: "jeans", titleEn: "Light-wash straight jeans", titleFr: "Jean droit délavé clair", descriptionEn: "High-waisted rigid denim with a straight leg and a slightly worn-in look.", descriptionFr: "Jean rigide taille haute, jambe droite, effet légèrement usé.", letterSizes: ["S"], euSizes: [36], measurements: { waist: 68, hips: 92, inseam: 76, length: 104 }, condition: "GOOD", price: 650, discount: { type: "PERCENT", value: 15 }, photo: "jeans-light-wash.jpg", color: "#bfcfe3" },
  { cat: "jeans", titleEn: "Pale blue mom jeans", titleFr: "Jean mom bleu pâle", descriptionEn: "Relaxed mom fit in a pale vintage wash. Comfortable and easy to style.", descriptionFr: "Coupe mom décontractée, délavage vintage pâle. Confortable et facile à porter.", letterSizes: ["M"], euSizes: [38], measurements: { waist: 72, hips: 98, inseam: 72 }, condition: "GOOD", price: 500, photo: "jeans-folded-blue.jpg", color: "#c9d6e8" },
  { cat: "jackets", titleEn: "Rust satin bomber jacket", titleFr: "Blouson aviateur satiné rouille", descriptionEn: "Lightweight satin-feel bomber with ribbed cuffs and a zip pocket on the sleeve.", descriptionFr: "Blouson aviateur léger effet satiné, poignets côtelés et poche zippée sur la manche.", letterSizes: ["M"], measurements: { bust: 108, shoulders: 44, sleeve: 60, length: 62 }, condition: "LIKE_NEW", price: 850, photo: "jacket-rust-bomber.jpg", color: "#ecd2c4" },
  { cat: "jackets", titleEn: "Denim jacket with sherpa collar", titleFr: "Veste en jean à col sherpa", descriptionEn: "Classic light denim jacket with a cosy sherpa collar.", descriptionFr: "Veste en jean clair classique avec un col sherpa douillet.", letterSizes: ["L"], sizeNotes: "Roomy fit", measurements: { bust: 110, shoulders: 46, sleeve: 60, length: 64 }, condition: "GOOD", price: 900, photo: "jacket-denim.jpg", color: "#c2d1e6" },
  { cat: "jackets", titleEn: "Black tailored blazer", titleFr: "Blazer noir ajusté", descriptionEn: "Sharp single-button blazer, fully lined. Dresses up jeans in a second.", descriptionFr: "Blazer un bouton à la coupe nette, entièrement doublé. Habille un jean en un instant.", letterSizes: ["M"], euSizes: [40], measurements: { bust: 96, shoulders: 40, sleeve: 60, length: 70 }, condition: "LIKE_NEW", price: 950, discount: { type: "SALE_PRICE", value: 750 }, photo: "jacket-black-blazer.jpg", color: "#d3d3d8" },
  { cat: "accessories", titleEn: "Woven straw basket bag", titleFr: "Panier en paille tressée", descriptionEn: "Handwoven straw basket bag with a woven band and a red tassel. Ideal for the beach or the market.", descriptionFr: "Panier en paille tressé main, bande tissée et pompon rouge. Idéal pour la plage ou le marché.", letterSizes: ["M"], sizeNotes: "One size, about 40 × 30 cm", condition: "LIKE_NEW", price: 350, photo: "bag-straw-tassel.jpg", color: "#f0e0c0" },
];

/** Titles of the first (placeholder-photo) sample set, replaced on demo sites by the photo samples. */
const LEGACY_SAMPLE_TITLES = [
  "Floral wrap midi dress", "Black slip dress", "Linen summer dress", "White broderie blouse", "Striped Breton top",
  "Silk camisole", "Pleated midi skirt", "Denim mini skirt", "High-waist straight jeans", "Black skinny jeans",
  "Wide-leg linen trousers", "Oversized denim jacket", "Woven straw bag",
];

const PHOTO_DIR = path.join(__dirname, "sample-photos");

async function samplePhoto(s: Sample): Promise<Buffer> {
  try {
    return await readFile(path.join(PHOTO_DIR, s.photo));
  } catch {
    return placeholderPhoto(s.cat, s.color);
  }
}

async function createSample(s: Sample, categoryId: string) {
  const p = await createProduct({
    titleEn: s.titleEn,
    titleFr: s.titleFr ?? null,
    descriptionEn: s.descriptionEn,
    descriptionFr: s.descriptionFr ?? null,
    categoryId,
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
  await addProductPhoto(p.id, await samplePhoto(s));
  await publishProduct(p.id);
  if (s.sold) {
    await sellProduct(p.id, { customerName: "Sample customer", phone: null, email: null, paymentMethod: "CASH", deliveryFee: 0, notes: "Sample offline sale" });
  }
}

/**
 * Adds the sample products (only with SEED_SAMPLE_DATA=true, i.e. demo sites):
 * - empty shop: all samples plus a sample batch with drafts;
 * - shop still holding the old placeholder samples: hides those and adds the photo samples once.
 * A shop with any other products is left alone.
 */
export async function seedSampleProducts() {
  const isEmpty = (await prisma.product.count()) === 0;
  if (!isEmpty) {
    const hasNewSamples = await prisma.product.count({ where: { deletedAt: null, titleEn: { in: SAMPLES.map((s) => s.titleEn) } } });
    if (hasNewSamples > 0) return;
    const legacy = await prisma.product.findMany({ where: { deletedAt: null, titleEn: { in: LEGACY_SAMPLE_TITLES } }, select: { id: true } });
    if (legacy.length === 0) return;
    let hidden = 0;
    for (const p of legacy) {
      try {
        await deleteProduct(p.id);
        hidden++;
      } catch {
        // Reserved in an order: leave it.
      }
    }
    console.log(`[seed] Removed ${hidden} old placeholder sample products`);
  }

  const cats = Object.fromEntries((await prisma.category.findMany()).map((c) => [c.slug, c.id]));
  let made = 0;
  for (const s of SAMPLES) {
    if (!cats[s.cat]) continue;
    await createSample(s, cats[s.cat]);
    made++;
  }
  console.log(`[seed] Added ${made} sample products with photos`);
  if (!isEmpty) return;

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
    console.log("[seed] Added a sample batch with 3 drafts");
  }
}
