import DefaultTheme from "vitepress/theme";
import { h } from "vue";
import "./custom.css";
import "./excerpts.css";

// A build of main, published under next/, sets VITE_DOCS_RELEASED to the released docs' path: every page then says it
// documents unreleased changes and links to the released docs.
const released = import.meta.env.VITE_DOCS_RELEASED;

export default {
  extends: DefaultTheme,
  Layout: () =>
    h(DefaultTheme.Layout, null, {
      "layout-top": () =>
        released
          ? h("div", { class: "next-notice" }, [
              "These pages document ",
              h("code", "main"),
              ", which isn't released yet. ",
              // target: a full page load, not the router, which would keep the link under next/
              h(
                "a",
                { href: released, target: "_self" },
                "Docs for the latest release",
              ),
            ])
          : null,
    }),
};
