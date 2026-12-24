import { defineConfig } from "vite";
import { ember } from "@nullvoxpopuli/ember-vite";
import svgJar from "@svg-jar/plugin/vite";
import Icons from "unplugin-icons/vite";
import { scopedCSS } from "ember-scoped-css/vite";

export default defineConfig({
  /**
   * ember-primitives positions popovers and tooltips with CSS anchor positioning,
   * so no resize or scroll listener runs for each tooltip.
   */
  define: {
    "import.meta.env.EMBER_PRIMITIVES_ANCHOR_POSITIONING": "true",
  },
  /**
   * nvp.ui picks its colors with light-dark(). For older browsers, the build would replace it
   * with variables that follow the operating system, and ignore the theme that the user picked.
   * These are the first versions with light-dark().
   */
  build: {
    cssTarget: ["chrome123", "edge123", "firefox120", "safari17.5"],
  },
  /**
   * nvp.ui imports its icons as .svg files, and svg-jar turns them into components.
   */
  plugins: [ember(), svgJar({ target: "ember" }), Icons({ compiler: "ember" }), scopedCSS()],
});
