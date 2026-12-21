import { LocalStore } from "./local";
import { SupabaseStore } from "./supabase";
import type { DataStore } from "./types";

let instance: DataStore | null = null;

/** Có biến môi trường Supabase -> dùng Supabase; không có -> chế độ Demo trên trình duyệt. */
export function getStore(): DataStore {
  if (instance) return instance;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  instance = url && key ? new SupabaseStore(url, key) : new LocalStore();
  return instance;
}

export type { DataStore } from "./types";
