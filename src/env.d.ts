/// <reference types="astro/client" />

declare global {
  interface Window {
    __openSearch?: () => void;
    __closeSearch?: () => void;
  }
}

export {};
