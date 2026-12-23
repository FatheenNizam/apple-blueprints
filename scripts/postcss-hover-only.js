// Touch screens keep :hover "stuck" on whatever a finger passes over, so every
// hover style only applies on devices that can really hover.
export function hoverOnly() {
  return {
    postcssPlugin: "hover-only",
    OnceExit(root, { AtRule }) {
      const rules = [];
      root.walkRules(/:hover/, (rule) => {
        for (let node = rule.parent; node; node = node.parent) {
          if (node.type === "atrule" && /\(\s*hover\s*:\s*hover\s*\)/.test(node.params)) return;
        }
        rules.push(rule);
      });
      for (const rule of rules) {
        const hover = rule.selectors.filter((selector) => selector.includes(":hover"));
        const other = rule.selectors.filter((selector) => !selector.includes(":hover"));
        const media = new AtRule({ name: "media", params: "(hover: hover)" });
        media.append(rule.clone({ selectors: hover }));
        rule.after(media);
        if (other.length) rule.selectors = other;
        else rule.remove();
      }
    },
  };
}
hoverOnly.postcss = true;
