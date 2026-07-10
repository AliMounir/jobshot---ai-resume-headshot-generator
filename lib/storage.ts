"use client";

import {
  Generation,
  MAX_STORED_GENERATIONS,
  STORAGE_KEY,
} from "@/lib/headshot";

export function loadGenerations(): Generation[] {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw) as Generation[];
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .filter((generation) => generation?.id && Array.isArray(generation.images))
      .slice(0, MAX_STORED_GENERATIONS);
  } catch {
    return [];
  }
}

export function saveGeneration(generation: Generation): Generation[] {
  const next = [generation, ...loadGenerations()].slice(0, MAX_STORED_GENERATIONS);

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Quota can be tight for base64 images; keep the UI result even if persistence fails.
  }

  return next;
}

export function replaceGenerations(generations: Generation[]): Generation[] {
  const next = generations.slice(0, MAX_STORED_GENERATIONS);

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Favorites are non-critical if the browser refuses local persistence.
  }

  return next;
}

export function clearGenerations(): void {
  window.localStorage.removeItem(STORAGE_KEY);
}
