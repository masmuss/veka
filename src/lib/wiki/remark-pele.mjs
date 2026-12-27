import { render } from "pele";
import { visit } from "unist-util-visit";

const MERMAID_LANGUAGE = "mermaid";

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export function remarkPele() {
  return (tree) => {
    visit(tree, "code", (node, index, parent) => {
      if (
        !parent ||
        index === undefined ||
        node.lang !== MERMAID_LANGUAGE ||
        node.value.trim() === ""
      ) {
        return;
      }

      const { svg } = render(node.value, {
        links: false,
        images: false,
      });

      parent.children[index] = {
        type: "html",
        value: `<figure class="pele-mermaid" data-pele-diagram><div class="pele-mermaid-viewport" data-pele-viewport tabindex="0" role="group" aria-label="Diagram viewport"><div class="pele-mermaid-canvas" data-pele-canvas>${svg}</div></div><div class="pele-mermaid-source" data-pele-source data-pagefind-ignore tabindex="0" hidden><code>${escapeHtml(node.value)}</code></div></figure>`,
      };
    });
  };
}
