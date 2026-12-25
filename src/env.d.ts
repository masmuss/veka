/// <reference types="astro/client" />

declare global {
  interface Window {
    __openSearch?: () => void;
    __closeSearch?: () => void;
  }
}

// oxlint-disable-next-line unicorn/require-module-specifiers -- module marker for global augmentation
export {};
