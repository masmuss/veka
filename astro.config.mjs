// @ts-check
import { unified } from "@astrojs/markdown-remark";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, fontProviders } from "astro/config";
import { fileURLToPath } from "url";
import path from "path";
import pagefind from "astro-pagefind";
import { SITE } from "./src/lib/site-config";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import wikiLink from "remark-wiki-link";
import {
  remarkWikiLinkAnchors,
  wikiLinkOptions,
} from "./src/lib/wiki/wiki-link-resolver.ts";
import { remarkCustomSyntax } from "./src/lib/wiki/remark-custom-syntax.mjs";
import { remarkStripContentH1 } from "./src/lib/wiki/remark-strip-h1.mjs";
import { remarkPele } from "./src/lib/wiki/remark-pele.mjs";
import { rehypeLazyImages } from "./src/lib/wiki/rehype-lazy-images.mjs";
import { rehypeExternalLinks } from "./src/lib/wiki/rehype-external-links.mjs";
import { rehypeTaskListLabels } from "./src/lib/wiki/rehype-task-list-labels.mjs";
import { buildWikiRedirects } from "./src/lib/wiki/redirects.ts";
import { getWikiHref } from "./src/lib/wiki/slug.ts";
import { readWikiDocuments } from "./src/lib/wiki/wiki-files.ts";
import { remarkAlert } from "remark-github-blockquote-alert";
import { remarkDefinitionList } from "remark-definition-list";
import mdx from "@astrojs/mdx";

import sitemap from "@astrojs/sitemap";

// bejamas:astro-fonts:start
/** @type {any} */
const BEJAMAS_ASTRO_FONTS = [
  {
    provider: fontProviders.google(),
    name: "Geist Mono",
    cssVariable: "--font-mono",
    subsets: ["latin"],
  },
  {
    provider: fontProviders.google(),
    name: "Geist",
    cssVariable: "--font-sans",
    subsets: ["latin"],
  },
  {
    provider: fontProviders.google(),
    name: "Spectral",
    cssVariable: "--font-heading",
    subsets: ["latin"],
  },
];
// bejamas:astro-fonts:end

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const contentRoot = process.env.VEKA_CONTENT_DIR
  ? path.resolve(__dirname, process.env.VEKA_CONTENT_DIR)
  : path.resolve(__dirname, "src/content/wiki");
const wikiRedirectPaths = new Set(
  buildWikiRedirects(
    readWikiDocuments(contentRoot).filter((document) => !document.draft),
  ).map((redirect) => getWikiHref(redirect.from)),
);

export default defineConfig({
  site: SITE.url,
  trailingSlash: "always",
  outDir: process.env.VEKA_OUT_DIR ?? "./dist",
  fonts: BEJAMAS_ASTRO_FONTS,
  vite: {
    plugins: [tailwindcss()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
  },
  integrations: [
    pagefind(),
    mdx(),
    sitemap({
      filter: (page) => !wikiRedirectPaths.has(new URL(page).pathname),
    }),
  ],
  markdown: {
    processor: unified({
      remarkPlugins: [
        remarkStripContentH1,
        remarkMath,
        [wikiLink, wikiLinkOptions],
        remarkWikiLinkAnchors,
        remarkDefinitionList,
        remarkCustomSyntax,
        remarkPele,
        remarkAlert,
      ],
      remarkRehype: {
        footnoteLabelProperties: {
          className: ["footnotes-heading"],
        },
      },
      rehypePlugins: [
        rehypeKatex,
        rehypeLazyImages,
        rehypeTaskListLabels,
        [rehypeExternalLinks, { siteOrigin: new URL(SITE.url).origin }],
      ],
    }),
    shikiConfig: {
      themes: {
        dark: "github-dark-high-contrast",
        light: "github-light-high-contrast",
      },
      defaultColor: false,
    },
  },
});
