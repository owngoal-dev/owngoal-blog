# OwnGoal Blog

Static security research & engineering blog for **OwnGoal Studio** (`https://blog.owngoal.dev`), built with **pnpm**, **Rspack**, **Tailwind CSS v4**, and build-time **Shiki** syntax highlighting, deployed to **Cloudflare Pages**.

## Commands

```bash
pnpm install        # install dependencies
pnpm dev            # local Rspack dev server (includes draft: true posts)
pnpm run build      # production static build into dist/ (excludes drafts)
pnpm run preview    # preview dist/ locally with Cloudflare Pages runtime
pnpm test           # run unit tests
pnpm run new "Title of Write-up"  # scaffold a new draft write-up folder
pnpm run deploy     # build and deploy dist/ to blog.owngoal.dev
pnpm run deploy:debug  # build with drafts and deploy to the debug site
```

## Authoring Write-ups

Each article lives either in a folder (`content/posts/YYYY-MM-DD-slug/index.md`, recommended when attaching diagrams or screenshots) or as a standalone file (`content/posts/YYYY-MM-DD-slug.md`).

### Frontmatter

```yaml
---
title: "Post Title"
date: "2027-01-01"
updated: "2027-01-05"          # optional
summary: "One-line summary used in archive and Open Graph tags."
target: "iOS 18.x / arm64e"    # optional affected scope
image: "./cover.png"           # optional OG image (relative or absolute)
draft: true                    # visible in pnpm dev, excluded from pnpm build
---
```

### Markdown Features

- **Shiki dual-theme code blocks** with optional filename/title and highlighted lines:
  ````markdown
  ```c title="xnu/bsd/kern/example.c" {3,7-9}
  // code here
  ```
  ````
- **Callouts**: `> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]`, `> [!CAUTION]`, `> [!VULN]`, `> [!TIMELINE]`.
- **Co-located media**: Reference `./diagram.svg` or `./screenshot.png` directly; assets are copied to `/posts/<slug>/` and support click-to-zoom lightbox.
- **GFM**: Tables, footnotes (`[^1]`), strikethrough, task lists, and collapsible `<details>` blocks.

## Cloudflare Deployment

Static assets are deployed from `dist/` to `https://blog.owngoal.dev` via `wrangler.toml`:

```bash
pnpm run deploy
```

GitHub Actions uses `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`:

- **Debug** (`ci.yml`): every push to `main` uploads all posts, drafts included, to the separate `owngoal-blog-debug` Worker on `workers.dev`. The site is public but marked `noindex`.
- **Final** (`deploy.yml`): `https://blog.owngoal.dev` changes only when someone runs the **Deploy final** workflow on `main`.

```bash
gh workflow run deploy.yml --repo owngoal-dev/owngoal-blog
```
