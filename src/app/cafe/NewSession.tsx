"use client";

import { useEffect } from "react";
import { orderPhotoFiles } from "@/lib/orderPhotos";
import { STRIPS_DRAFT_KEY, draftPhotoFiles, notePhotos, releaseUnusedPhotos } from "../book/devicePhotos";
import { setOrder } from "../book/orderStore";

/** The welcome screen starts a fresh session: anything the last guest left unsent on this device is cleared away. */
export function NewSession() {
  useEffect(() => {
    notePhotos(draftPhotoFiles());
    try { window.localStorage.removeItem(STRIPS_DRAFT_KEY); } catch { /* storage blocked */ }
    setOrder((o) => {
      notePhotos(orderPhotoFiles(o));
      return { ...o, pages: [] };
    });
    releaseUnusedPhotos();
  }, []);
  return null;
}
