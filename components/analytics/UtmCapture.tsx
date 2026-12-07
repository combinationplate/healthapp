"use client";

import { useEffect } from "react";
import { captureUtm } from "@/lib/attribution";

/**
 * Mounted once in the root layout. Saves campaign tags from the URL a visitor
 * lands on, so signup can attach them to the new account. Renders nothing.
 */
export function UtmCapture() {
  useEffect(() => {
    captureUtm(window.location.search);
  }, []);
  return null;
}
