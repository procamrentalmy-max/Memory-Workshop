// Photo filters customers can put on a photo (photo strips, collages, photo shapes). The list lives here so
// the server can check a filter name; the drawing code is in components/photoFilters.ts.

export const FILTER_GROUPS = [
  {
    label: "Y2K & digicam",
    filters: [
      { id: "ccd", label: "CCD" },
      { id: "dv", label: "DV cam" },
      { id: "vhs", label: "VHS" },
      { id: "y2k", label: "Y2K glow" },
      { id: "disposable", label: "Disposable" },
      { id: "flash", label: "Flash" },
      { id: "night-cam", label: "Night cam" },
      { id: "screen-lit", label: "Screen lit" },
      { id: "pink-prism", label: "Pink prism" },
    ],
  },
  {
    label: "Film & moods",
    filters: [
      { id: "sunset-grain", label: "Sunset grain" },
      { id: "teal-grain", label: "Teal grain" },
      { id: "retro-film", label: "Retro film" },
      { id: "lomo", label: "Lomo" },
      { id: "golden", label: "Golden" },
      { id: "sun-kiss", label: "Sun kiss" },
      { id: "autumn", label: "Autumn" },
      { id: "soft-matte", label: "Soft matte" },
      { id: "vivid", label: "Vivid" },
    ],
  },
  {
    label: "Black & white",
    filters: [
      { id: "noir", label: "Noir" },
      { id: "soft-mono", label: "Soft mono" },
      { id: "bw", label: "B&W" },
      { id: "sepia", label: "Sepia" },
    ],
  },
  {
    label: "Art & glitch",
    filters: [
      { id: "poster", label: "Poster" },
      { id: "halftone", label: "Halftone" },
      { id: "pop-dots", label: "Pop dots" },
      { id: "pixel", label: "Low-res pixel" },
      { id: "solar", label: "Solar" },
      { id: "glitch", label: "Glitch" },
      { id: "acid", label: "Acid" },
    ],
  },
  {
    label: "Camera sensors",
    filters: [
      { id: "cctv", label: "CCTV" },
      { id: "night-vision", label: "Night vision" },
      { id: "thermal", label: "Thermal" },
      { id: "infrared", label: "Infrared" },
      { id: "blacklight", label: "Blacklight" },
    ],
  },
] as const;

export type FilterId = (typeof FILTER_GROUPS)[number]["filters"][number]["id"];
export const FILTERS = FILTER_GROUPS.flatMap((g) => g.filters as readonly { id: FilterId; label: string }[]);
export const FILTER_IDS: readonly string[] = FILTERS.map((f) => f.id);
export const filterLabel = (id: string | undefined) => FILTERS.find((f) => f.id === id)?.label ?? "Original";
