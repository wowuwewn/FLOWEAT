"use client";
/**
 * Menu ratings kept in this browser (localStorage). There is no shared store on the deployed site
 * and no accounts, so the author is "this browser": one rating per menu, editable and deletable
 * here, never sent anywhere and never seen on another device. Screens say so.
 */
import { useSyncExternalStore } from "react";
import { normalizeRating, removeRating, upsertRating, type Rating } from "@/core/ratings";

const KEY = "floweat.ratings.v1";
const EVENT = "floweat:ratings";
const EMPTY: Rating[] = [];
let cache: { raw: string | null; value: Rating[] } = { raw: null, value: EMPTY };

function readRaw(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function ratings(): Rating[] {
  const raw = readRaw();
  if (raw === cache.raw) return cache.value;
  let value: Rating[] = EMPTY;
  try {
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    // keep only well-formed entries, one per menu (a hand-edited or old value never breaks the page)
    value = (Array.isArray(parsed) ? parsed : []).reduce<Rating[]>((acc, x) => {
      const o = x as Partial<Rating> | null;
      const ok = !!o && typeof o === "object" && typeof o.menuId === "string" && Number.isInteger(o.stars) && (o.text === undefined || typeof o.text === "string");
      const r = ok ? normalizeRating(o.menuId!, o.stars!, o.text ?? "", Number(o.at) || 0) : null;
      return r && !acc.some((y) => y.menuId === r.menuId) ? [...acc, r] : acc;
    }, []);
  } catch {
    value = EMPTY;
  }
  cache = { raw, value };
  return value;
}

function save(list: Rating[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(EVENT));
  return true;
}

/** Saves (or replaces) this browser's rating for the menu. False when it could not be saved. */
export function rateMenu(menuId: string, stars: number, text: string): boolean {
  const r = normalizeRating(menuId, stars, text, Date.now());
  if (!r) return false;
  return save(upsertRating(ratings(), r));
}

export function deleteRating(menuId: string): boolean {
  return save(removeRating(ratings(), menuId));
}

function subscribe(cb: () => void) {
  const onStorage = (e: StorageEvent) => e.key === KEY && cb();
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function useRatings(): Rating[] {
  return useSyncExternalStore(subscribe, ratings, () => EMPTY);
}
