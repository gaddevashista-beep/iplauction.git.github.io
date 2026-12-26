"use client";

import { useEffect, useState } from "react";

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

/** Returns a stable per-browser token once mounted (null during SSR). */
export function useIdentity() {
  const [token, setToken] = useState<string | null>(null);
  const [name, setNameState] = useState("");

  useEffect(() => {
    setToken(getOrCreateToken());
    setNameState(getSavedName());
  }, []);

  const setName = (value: string) => {
    setNameState(value);
    saveName(value);
  };

  return { token, name, setName };
}
