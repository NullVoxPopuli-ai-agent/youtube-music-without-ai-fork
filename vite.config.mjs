import { defineConfig } from "vite";
import { ember } from "@nullvoxpopuli/ember-vite";
import svgJar from "@svg-jar/plugin/vite";
import Icons from "unplugin-icons/vite";
import { scopedCSS } from "ember-scoped-css/vite";

/**
 * zoundhub.com sends no CORS headers, so the browser gets its artist list through this server.
 */
const proxy = {
  "/zoundhub": {
    target: "https://zoundhub.com",
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/zoundhub/, ""),
  },
};

export default defineConfig({
  /**
   * ember-primitives positions popovers and tooltips with CSS anchor positioning,
   * so no resize or scroll listener runs for each tooltip.
   */
  define: {
    "import.meta.env.EMBER_PRIMITIVES_ANCHOR_POSITIONING": "true",
  },
  /**
   * nvp.ui imports its icons as .svg files, and svg-jar turns them into components.
   */
  plugins: [ember(), svgJar({ target: "ember" }), Icons({ compiler: "ember" }), scopedCSS()],
  server: { proxy },
  preview: { proxy },
});
