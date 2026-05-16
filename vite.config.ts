/// <reference types="vitest/config" />
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

/**
 * GitHub project site: assets are served from "/<repo>/".
 * - In GitHub Actions, GITHUB_REPOSITORY is set.
 * - Override with VITE_BASE_PATH (e.g. VITE_BASE_PATH=/no_rfcable/)
 */
function resolveBase(): string {
  const override = process.env.VITE_BASE_PATH?.trim();
  if (override) {
    const normalized = override.startsWith("/") ? override : `/${override}`;
    return normalized.endsWith("/") ? normalized : `${normalized}/`;
  }
  const repo = process.env.GITHUB_REPOSITORY?.split("/")[1];
  if (repo?.endsWith(".github.io")) return "/";
  if (repo) return `/${repo}/`;
  return "/";
}

/** Absolute site root for canonical / Open Graph (GitHub Pages or SITE_URL). */
function resolvePublicSiteUrl(): string {
  const explicit = process.env.SITE_URL?.trim();
  if (explicit) {
    return explicit.endsWith("/") ? explicit : `${explicit}/`;
  }
  const gr = process.env.GITHUB_REPOSITORY?.trim();
  if (!gr?.includes("/")) return "";
  const [owner, repo] = gr.split("/", 2);
  if (!owner || !repo) return "";
  return `https://${owner}.github.io/${repo}/`;
}

function htmlPublicSiteUrl(): Plugin {
  const placeholder = "__SITE_URL__";
  const stripEmptyUrlTags = (html: string) =>
    html
      .replace(
        new RegExp(`^[ \\t]*<link rel="canonical" href="${placeholder}" \\/>\\r?\\n?`, "m"),
        ""
      )
      .replace(
        new RegExp(
          `^[ \\t]*<meta property="og:url" content="${placeholder}" \\/>\\r?\\n?`,
          "m"
        ),
        ""
      )
      .replace(
        new RegExp(
          `^[ \\t]*<meta name="twitter:url" content="${placeholder}" \\/>\\r?\\n?`,
          "m"
        ),
        ""
      );

  return {
    name: "html-public-site-url",
    transformIndexHtml(html) {
      const url = resolvePublicSiteUrl();
      if (!url) return stripEmptyUrlTags(html);
      return html.replaceAll(placeholder, url);
    },
  };
}

export default defineConfig({
  base: resolveBase(),
  plugins: [react(), htmlPublicSiteUrl()],
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
  },
});
