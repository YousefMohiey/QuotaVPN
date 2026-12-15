import { clsx, type ClassValue } from "clsx"
import type { KeyboardEvent } from "react"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Space is the game's jump key and the browser's button activation key. A
 * focused connect control must not flip the tunnel when someone taps Space
 * (Valorant players do it constantly); Enter and clicks still activate it.
 */
export function blockSpaceKey(e: KeyboardEvent<HTMLElement>) {
  if (e.key === " " || e.code === "Space" || e.key === "Spacebar") e.preventDefault()
}
