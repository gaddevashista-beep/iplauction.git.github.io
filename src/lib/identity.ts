"use client";

import { useSyncExternalStore } from "react";

const TOKEN_KEY = "ipl_auction_token";
const NAME_KEY = "ipl_auction_name";

function makeToken(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `t_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

export function getOrCreateToken(): string {
  if (typeof window === "undefined") return "";
  let token = window.localStorage.getItem(TOKEN_KEY);
  if (!token) {
    token = makeToken();
    window.localStorage.setItem(TOKEN_KEY, token);
  }
  return token;
}

export function getSavedName(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(NAME_KEY) ?? "";
}

export function saveName(name: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(NAME_KEY, name);
}

// --- External store over localStorage (React-recommended pattern) --------
// Snapshots are cached so `useSyncExternalStore` sees stable values
// between renders; subscribers are notified when the saved name changes.
let cachedToken: string | null = null;
let cachedName: string | null = null;
const listeners = new Set<() => void>();

function subscribe(callback: () => void): () => void {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

function emit() {
  for (const listener of listeners) listener();
}

function getTokenSnapshot(): string {
  if (cachedToken === null) cachedToken = getOrCreateToken();
  return cachedToken;
}

function getNameSnapshot(): string {
  if (cachedName === null) cachedName = getSavedName();
  return cachedName;
}

function getServerTokenSnapshot(): string | null {
  return null;
}

function getServerNameSnapshot(): string {
  return "";
}

/** Returns a stable per-browser token once mounted (null during SSR). */
export function useIdentity() {
  const token = useSyncExternalStore(subscribe, getTokenSnapshot, getServerTokenSnapshot);
  const name = useSyncExternalStore(subscribe, getNameSnapshot, getServerNameSnapshot);

  const setName = (value: string) => {
    cachedName = value;
    saveName(value);
    emit();
  };

  return { token, name, setName };
}
