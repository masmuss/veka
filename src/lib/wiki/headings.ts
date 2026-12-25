import GithubSlugger from "github-slugger";
import { fromMarkdown } from "mdast-util-from-markdown";
import { toString } from "mdast-util-to-string";
import { visit } from "unist-util-visit";

interface WikiHeading {
  text: string;
  slug: string;
}

function extractHeadings(markdown: string): WikiHeading[] {
  const tree = fromMarkdown(markdown);
  const slugger = new GithubSlugger();
  const headings: WikiHeading[] = [];

  visit(tree, "heading", (node) => {
    if (node.depth === 1) return;
    const text = toString(node);
    headings.push({ text, slug: slugger.slug(text) });
  });

  return headings;
}

export function extractHeadingSlugs(markdown: string): string[] {
  return extractHeadings(markdown).map((heading) => heading.slug);
}

export function selectTocHeadings<T extends { depth: number; slug: string }>(
  headings: T[],
): T[] {
  return headings.filter(
    (heading) =>
      heading.depth >= 2 &&
      heading.depth <= 4 &&
      heading.slug !== "footnote-label",
  );
}
