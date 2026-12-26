import { render } from "pele";
import { visit } from "unist-util-visit";

const MERMAID_LANGUAGE = "mermaid";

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
        value: `<div class="pele-mermaid">${svg}</div>`,
      };
    });
  };
}
