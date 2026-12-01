// Central business data. Edit prices and products here.

export const STUDIO = {
  name: "Memory Workshop",
  tagline: "A hands-on memory creation studio",
  email: "hello@memoryworkshop.my",
  phone: "+60 12-345 6789",
  address: "Kuala Lumpur, Malaysia",
  hours: "Tue – Sun · 10:00 am – 10:00 pm",
};

export const PRICING = {
  extraHalfHour: 7, // RM per 30 minutes after the Full Memory Package's hour
  premiumPaper: [0, 0] as const, // all papers are free-flow, premium included
  graceMinutes: 15, // a new half hour is charged only once they're more than 15 minutes into it
  receiptPhoto: 3, // RM, a walk-in receipt photo print
  photoSheet: 3.2, // RM per A4 photo sheet (an A4 photo print)
  a5Print: 2.2, // RM, a single A5 photo print (or a photo strips sheet)
  a4Print: 3.2, // RM, a single A4 photo print
  stickerA5: 4, // RM, sticker printing on an A5 sheet
  stickerA4: 7, // RM, sticker printing on an A4 sheet
  a4Colour: 1.5, // RM, an A4 colour print on plain paper
  a4Mono: 0.5, // RM, an A4 black & white print on plain paper
  currency: "RM",
};

export type PackageId = "one" | "two";
export type Package = {
  id: PackageId;
  name: string;
  price: number; // RM per person
  minutes: number; // studio time included
  activities: number; // how many activities
  includes: string[];
  sheets: number; // A4 photo sheets included (none in Option B)
  typical?: string;
  note?: string;
  addOn?: boolean;
};

/** Option B: one choice per person, 1 activity (45 minutes) or 2 activities (1 hour). */
export const PACKAGES: Package[] = [
  { id: "one", name: "1 activity", price: 17, minutes: 45, activities: 1, sheets: 0, includes: ["Choose 1 activity", "45 minutes for your activity"] },
  {
    id: "two", name: "2 activities", price: 32, minutes: 60, activities: 2, sheets: 0, includes: ["Choose 2 activities", "1 hour for your activities"],
    note: "Popular: NFC making + photobooth",
  },
];
export const PACKAGE_IDS = PACKAGES.map((p) => p.id);
export const packageById = (id: string) => PACKAGES.find((p) => p.id === id);

export type ActivityId = "photobooth" | "sticker" | "nfc" | "scrapbook";
export type Activity = { id: ActivityId; name: string; short: string; includes: string[] };
/** The activities customers choose from. */
export const ACTIVITIES: Activity[] = [
  { id: "photobooth", name: "Photobooth collage designing", short: "Photobooth", includes: ["15 minutes in the photobooth", "30 minutes to design your 4 photo strips", "4 photo strips (one A5 print)"] },
  { id: "sticker", name: "Photo sticker collage making", short: "Photo sticker collage", includes: ["An A5 photo sticker collage"] },
  {
    id: "nfc", name: "NFC keychain or magnet making", short: "NFC making",
    includes: ["1 keychain or magnet with an NFC tag", "Tap it with any phone to play your video or music", "2 months of free storage (up to 10 NFC)"],
  },
  {
    id: "scrapbook", name: "Scrapbook making", short: "Scrapbook making",
    includes: ["Studio access: stationery and free-flow papers", "Choose 2 scrapbook mechanics", "1 A5 photo print", "A free accordion booklet"],
  },
];
export const ACTIVITY_IDS = ACTIVITIES.map((a) => a.id);
export const activityById = (id: string) => ACTIVITIES.find((a) => a.id === id);

/** Packages include 1 hour (used for calendar invites and, later, seating). */
export const SESSION_HOURS = 1;

/* ───────────── Option C: timed visits ───────────── */

/** For now the design tools (photo strips, photo prints, sticker maker) and printing are open to everyone, checked in or not.
 *  Set to false to open them only during a visit again. */
export const DESIGN_TOOLS_OPEN_TO_ALL = true;

/** How a visit is charged. Staff choose it when they check the customer in. */
export type VisitKind = "package" | "scrapbook" | "jewellery";
export const FULL_MEMORY_PACKAGE = {
  name: "Full Memory Package",
  price: 32,
  minutes: 60,
  includes: ["1 hour of studio time", "A badge or a magnet", "An accordion booklet", "2 NFC tags", "1 A5 sticker print", "1 A5 photo print"],
};
/** Studio time without the package: per half hour, or per hour (two half hours). Jewellery making has no time charge. */
export const TIME_RATES: Record<"scrapbook", { name: string; halfHour: number; hour: number }> = {
  scrapbook: { name: "Scrapbook time", halfHour: 9, hour: 16 },
};
export const VISIT_KINDS: { id: VisitKind; name: string; short: string }[] = [
  { id: "package", name: "Full Memory Package", short: "Package" },
  { id: "scrapbook", name: "Scrapbook time", short: "Scrapbook" },
  { id: "jewellery", name: "Jewellery only (no studio time)", short: "Jewellery" },
];
/**
 * Photobooths (two rooms, for staff), free with studio time: one 15-minute session per person, and its photo strip
 * print is free. Another session only when nobody is waiting (its strips print at the usual A5 price).
 */
export const PHOTOBOOTH = {
  rooms: [1, 2] as const,
  options: [{ minutes: 15, price: 0 }] as const,
  open: { from: "10:00", to: "22:00", closedDays: [1] as number[] }, // closed on Mondays (0 = Sunday)
};
export const boothPrice = (minutes: number) => PHOTOBOOTH.options.find((o) => o.minutes === minutes)?.price ?? 0;
export const TIME_RULE = `Scrapbook time is RM${TIME_RATES.scrapbook.halfHour} per half hour or RM${TIME_RATES.scrapbook.hour} per hour. Jewellery making has no time charge: you only pay for the bracelet or necklace. The Full Memory Package (RM${FULL_MEMORY_PACKAGE.price}) includes the first hour, then RM${PRICING.extraHalfHour} per half hour. The photobooth is free with your studio time. A new half hour starts counting only after ${PRICING.graceMinutes} minutes.`;

/** Extra time, in plain words. */
export const PHOTOBOOTH_RULE = `Free with your studio time: one ${PHOTOBOOTH.options[0].minutes}-minute photobooth session each, and your first photo strip print is on us. Want another go? Book again when there's no queue (extra strip prints ${formatRM(PRICING.a5Print)}).`;

export const EXTRA_TIME_RULE = `Studio access (stationery and free-flow papers) comes with scrapbook making. For any other activity, or for more time, studio time is RM${PRICING.extraHalfHour} per 30 minutes (jewellery making has no time charge). There's no grace period, so we'll let you know when your time is up.`;
/** Papers during studio time. */
export const PAPER_RULE = "All papers are free-flow during your visit, including colourful card papers and premium papers.";

/** Seating capacity. Set once the studio layout is known; null = no limit enforced yet. */
export const SEATING: { seats: number | null } = { seats: null };

/** Arrival times every 30 min; the last arrival leaves time for a 1-hour package before 10 pm. */
export const ARRIVAL_TIMES = Array.from({ length: 23 }, (_, i) => {
  const mins = 10 * 60 + i * 30; // 10:00 … 21:00
  return `${String(Math.floor(mins / 60)).padStart(2, "0")}:${mins % 60 === 0 ? "00" : "30"}`;
});

export function to12h(t: string) {
  const [h, m] = t.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

export function formatRM(amount: number) {
  return `RM${amount.toLocaleString("en-MY", {
    minimumFractionDigits: amount % 1 ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export type Product = {
  name: string;
  price: number;
  maxPrice?: number; // for a price range, e.g. RM3.50–6.50
  note?: string;
};

/** "RM7.00", "RM3.50–6.50" for a range, or "Free". */
export const priceLabel = (p: Pick<Product, "price" | "maxPrice">) =>
  p.maxPrice ? `${formatRM(p.price)}–${formatRM(p.maxPrice).replace(/^RM/, "")}` : p.price === 0 ? "Free" : formatRM(p.price);

/** Bracelets and necklaces you make at the studio. No studio time is charged for making them. */
export const BRACELETS: Product[] = [
  { name: "Bracelet", price: 11 },
  { name: "Necklace", price: 19 },
  { name: "Bracelet + necklace", price: 28 },
];

/**
 * NFC storage (keeps the videos and music on NFC keychains and magnets playing). NFC making includes the first
 * 2 months free. `perMonth` is what staff say to compare the plans.
 */
export type StoragePlan = { name: string; price: number; per?: string; limit: string; perMonth?: string; note?: string };
export const NFC_STORAGE: StoragePlan[] = [
  { name: "First 2 months", price: 0, limit: "up to 10 NFC", note: "Free with NFC making" },
  { name: "Monthly", price: 1.5, per: "a month", limit: "up to 10 NFC" },
  { name: "1 year", price: 12, limit: "up to 10 NFC", perMonth: "RM1 a month" },
  { name: "3 years", price: 30, limit: "up to 20 NFC", perMonth: "about 83 sen a month" },
  { name: "10 years", price: 50, limit: "up to 30 NFC", perMonth: "about 42 sen a month" },
];
export const NFC_STORAGE_RULE = "NFC making includes 2 months of free storage for up to 10 NFC. After that, keep your videos and music playing for RM1.50 a month, RM12 a year, RM30 for 3 years (up to 20 NFC) or RM50 for 10 years (up to 30 NFC).";

/** What studio time gives you (stationery and papers). */
export const FREE_SUPPLIES: { group: string; items: string[] }[] = [
  { group: "Cutters & tapes", items: ["Shaped cutters and corner punches", "Washi and decorative tapes", "Stamps and gel pens", "Themed sticker sheets"] },
  { group: "Ribbons & accessories", items: ["Ribbons in every colour", "Embellishments and accessories", "Glue, scissors and the basics"] },
  { group: "Papers", items: ["Free-flow papers", "Colourful card papers", "Premium papers, free too"] },
];

/** Free in every visit (shown as perks). */
export const FREE_PERKS = "Every visit comes with free-flow water and a free pastry tasting every hour.";

/** Badges and keychains. */
export const BADGES: Product[] = [
  { name: "Badge", price: 3 },
  { name: "Keychain or magnet", price: 1, note: "RM0.60 with any badge" },
];

/** NFC tags, priced by what they play, on top of the badge, keychain or magnet. */
export const NFC_PRICES: Product[] = [
  { name: "Music", price: 1 },
  { name: "Video up to 10 seconds", price: 1.5 },
  { name: "Video up to 30 seconds", price: 2 },
  { name: "Video up to 1 minute", price: 4.5 },
];
export const NFC_RULE = "NFC tags are priced by what they play, on top of the badge, keychain or magnet. Your first NFC keychain or magnet comes with the NFC making activity.";

/** Things to buy at the studio. */
export const SHOP: { group: string; blurb: string; items: Product[] }[] = [
  {
    group: "Prints, papers & scrapbooks",
    blurb: "Print more memories, and keep them somewhere special.",
    items: [
      { name: "A5 photo print", price: PRICING.a5Print },
      { name: "A4 photo print", price: PRICING.a4Print },
      { name: "A4 colour print (plain paper)", price: PRICING.a4Colour },
      { name: "A4 black & white print (plain paper)", price: PRICING.a4Mono },
      { name: "Receipt photo print (walk in, no booking)", price: PRICING.receiptPhoto },
      { name: "Sticker printing, A5 sheet", price: PRICING.stickerA5 },
      { name: "Sticker printing, A4 sheet", price: PRICING.stickerA4 },
      { name: "15-page scrapbook", price: 15 },
      { name: "30-page scrapbook", price: 20 },
      { name: "2 extra scrapbook pages", price: 1 },
    ],
  },
];

/** Café drinks: the regular price, and the price when added to a visit (also used when pre-ordering). */
/** `price` null = only sold with a visit. */
export type Drink = { name: string; price: number | null; sessionPrice: number };
export const DRINKS: Drink[] = [
  { name: "Americano", price: 6.5, sessionPrice: 4.9 },
  { name: "Pot of tea (free refills)", price: null, sessionPrice: 4.9 },
  { name: "Latte", price: 8.5, sessionPrice: 7 },
  { name: "Cappuccino", price: 8.5, sessionPrice: 7 },
  { name: "Matcha", price: 8.5, sessionPrice: 8.5 }, // session price not decided yet
  { name: "Chocolate", price: 8.5, sessionPrice: 8.5 }, // session price not decided yet
];

const drinkByName = (name: string) => DRINKS.find((d) => d.name === name)!;

export const PASTRIES: Product[] = [
  { name: "Apple fritter", price: 6.5 },
  { name: "Danish pastry", price: 7 },
  { name: "Croissant", price: 3.5, maxPrice: 6.5 },
];

/** Every drink at the regular price comes with a coupon printed on seed paper. */
export const SEED_COUPON = "Every drink at the regular price comes with a seed paper coupon: 20% off your next drink during your visit. Plant it afterwards and it grows.";

export const FAQS = [
  {
    q: "How does it work?",
    a: `Walk in, no booking needed. Show the check-in QR on your page at the front desk and your time starts. Choose the ${FULL_MEMORY_PACKAGE.name} (${formatRM(FULL_MEMORY_PACKAGE.price)}: 1 hour plus a badge or a magnet, an accordion booklet, 2 NFC tags, an A5 sticker print and an A5 photo print), scrapbook time (${formatRM(TIME_RATES.scrapbook.halfHour)} per half hour, ${formatRM(TIME_RATES.scrapbook.hour)} per hour), or come to make jewellery: no time charge, just ${formatRM(BRACELETS[0].price)} a bracelet, ${formatRM(BRACELETS[1].price)} a necklace or ${formatRM(BRACELETS[2].price)} for both. When you leave, tap "I'm leaving" and your page adds it all up.`,
  },
  {
    q: "How is my time counted?",
    a: `From check-in to when you tap "I'm leaving". The photobooth is free and doesn't change your time. A new half hour is only charged once you're more than ${PRICING.graceMinutes} minutes into it, so packing up doesn't cost extra. After the package's hour, extra time is ${formatRM(PRICING.extraHalfHour)} per half hour.`,
  },
  {
    q: "How do I book the photobooth?",
    a: `${PHOTOBOOTH_RULE} Join the queue or book a time on our Photobooth page (scan the QR in the studio). Your page tells you which photobooth and when it's your turn.`,
  },
  {
    q: "Can I use the stationery and papers?",
    a: "Yes. Stationery, cutters, tapes and stamps come with your studio time, and all papers are free-flow, colourful card and premium papers included.",
  },
  {
    q: "Do I need to be good at art or crafts?",
    a: "Not at all. You make everything yourself with our materials, tools and simple instructions, and our team is happy to help.",
  },
  {
    q: "How do my photo prints and stickers work?",
    a: `During your visit, design on your phone: photobooth strips (4 strips on an A5, ${formatRM(PRICING.a5Print)}), A4 photo prints (${formatRM(PRICING.a4Print)}) and sticker sheets cut straight from your photos (${formatRM(PRICING.stickerA5)} A5, ${formatRM(PRICING.stickerA4)} A4), with 34 photo filters. Send them to print and they're added to your bill. Just passing by? Walk in for a receipt photo print, ${formatRM(PRICING.receiptPhoto)}.`,
  },
  {
    q: "What happens to my photos?",
    a: "They're only kept while you make your prints and until we've printed them. As soon as you've settled your bill and leave, they're deleted. Cut-outs in the sticker maker never leave your phone until you print.",
  },
  {
    q: "Is there food and coffee?",
    a: `Free-flow water, and a free pastry tasting every hour. Our café serves coffee, matcha, chocolate and pastries. Add an Americano or a pot of tea with free refills to your visit for ${formatRM(drinkByName("Americano").sessionPrice)}, or a latte or cappuccino for ${formatRM(drinkByName("Latte").sessionPrice)}. ${SEED_COUPON}`,
  },
  {
    q: "How do NFC keychains and magnets work?",
    a: `A tiny NFC tag plays your music or a video of up to 1 minute when you tap it with a phone, no app needed. The ${FULL_MEMORY_PACKAGE.name} includes a magnet and 2 NFC tags with 2 months of free storage. Extra tags: RM1 for music, RM1.50 for a video up to 10 seconds, RM2 up to 30 seconds or RM4.50 up to 1 minute, plus the badge (RM3), keychain or magnet (RM1). Storage after 2 months: RM1.50 a month, RM12 a year, RM30 for 3 years or RM50 for 10 years.`,
  },
  {
    q: "Is it suitable for kids?",
    a: "Yes, families are very welcome. Younger children should be accompanied by an adult.",
  },
];
