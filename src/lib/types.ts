import type { Collage } from "./collage";
import type { FilterId } from "./filters";
import type { ShapeSheet } from "./shapes";
import type { StripSheet } from "./strips";

/** Public link to a website file such as the café menu PDF. */
export const siteFileSrc = (file: string) =>
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/site-files/${encodeURIComponent(file)}`;

/** The café menu PDF currently shown on the shop page. */
export type CafeMenu = { file: string; uploadedAt: string };

/**
 * A customer's photo placed in a frame. The photo always covers the frame;
 * `zoom` (1 = just covers) crops in, and `x`/`y` (0–100) choose which part shows.
 */
export type PhotoFill = {
  file: string; // stored name, served from /api/photos/<file>
  w: number; // photo pixel size
  h: number;
  zoom: number;
  x: number;
  y: number;
  filter?: FilterId; // a photo filter (see lib/filters.ts); none = the original colours
};

/** A photo page: one printed sheet (A4, or A5 for photo strips). */
export type OrderPage =
  | { kind: "collage"; id: string; collage: Collage } // an A4 sheet split into photo sections (see lib/collage.ts)
  | { kind: "shapes"; id: string; sheet: ShapeSheet } // photos in shapes drawn on a blank A4 (see lib/shapes.ts)
  | { kind: "strips"; id: string; sheet: StripSheet } // 4 photobooth strips on an A5 (see lib/strips.ts)
  | { kind: "stickers"; id: string; size: "a5" | "a4"; photo: PhotoFill }; // a sticker sheet, drawn by the sticker maker as one picture

export type Order = {
  packages?: Record<string, number>; // package id -> how many people take it
  activities?: string[]; // activity ids the group would like, so staff can get them ready
  visit: { date: string; time: string; people: number } | null;
  pages: OrderPage[];
  drinks: Record<string, number>; // drink name -> quantity
};

export const EMPTY_ORDER: Order = { packages: {}, visit: null, pages: [], drinks: {} };

/** Largest photo a customer can upload (must match the "customer-photos" bucket's file size limit). */
export const MAX_PHOTO_BYTES = 30 * 1024 * 1024;

/** Stored customer photo names look like "<uuid>.jpg". */
export const PHOTO_FILE_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$/;
