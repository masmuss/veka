import GithubSlugger from "github-slugger";
import { fromMarkdown } from "mdast-util-from-markdown";
import { toString } from "mdast-util-to-string";
import { visit } from "unist-util-visit";

export interface WikiHeading {
  text: string;
  slug: string;
}

export function extractHeadings(markdown: string): WikiHeading[] {
  const tree = fromMarkdown(markdown);
  const slugger = new GithubSlugger();
  const headings: WikiHeading[] = [];

  visit(tree, "heading", (node) => {
    const text = toString(node);
    headings.push({ text, slug: slugger.slug(text) });
  });

  return headings;
}

export function extractHeadingSlugs(markdown: string): string[] {
  return extractHeadings(markdown).map((heading) => heading.slug);
}
