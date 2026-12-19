import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Black or white text, whichever can be read on a "#rrggbb" background. */
export function textOn(colour: string): string {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 140 ? "#111827" : "#ffffff";
}

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
