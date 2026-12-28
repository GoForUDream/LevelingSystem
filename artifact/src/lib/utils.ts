import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { localFetch } from "@/local/api"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// API Configuration
export const API_URL = ""

/** Same requests as before, answered inside the page (see src/local). */
export function apiFetch(input: string, init: RequestInit = {}) {
  return localFetch(input, init)
}
