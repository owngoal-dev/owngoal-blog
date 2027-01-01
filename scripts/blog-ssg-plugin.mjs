import fs from 'node:fs/promises';
import path from 'node:path';
import { loadPosts } from '../src/content/posts.mjs';
import {
  renderHomePage,
  renderNotFoundPage,
  renderPostPage,
} from '../src/templates/html.mjs';
import {
  renderRobotsTxt,
  renderSitemap,
} from '../src/templates/feeds.mjs';

export class BlogSsgPlugin {
  constructor({ postsDir = path.resolve('content/posts'), includeDrafts = false } = {}) {
    this.postsDir = postsDir;
    this.includeDrafts = includeDrafts;
  }

  apply(compiler) {
    const { Compilation, sources } = compiler.webpack;

    compiler.hooks.thisCompilation.tap('BlogSsgPlugin', (compilation) => {
      compilation.contextDependencies.add(this.postsDir);

      compilation.hooks.processAssets.tapPromise(
        {
          name: 'BlogSsgPlugin',
          stage: Compilation.PROCESS_ASSETS_STAGE_SUMMARIZE,
        },
        async () => {
          const entry = compilation.entrypoints.get('site');
          const entryFiles = entry ? entry.getFiles() : [];

          const cssFiles = entryFiles
            .filter((file) => file.endsWith('.css') && !file.includes('.hot-update.'))
            .map((file) => `/${file}`);
          const jsFiles = entryFiles
            .filter((file) => file.endsWith('.js') && !file.includes('.hot-update.'))
            .map((file) => `/${file}`);

          const posts = await loadPosts({
            postsDir: this.postsDir,
            includeDrafts: this.includeDrafts,
          });

          for (const post of posts) {
            compilation.fileDependencies.add(post.sourcePath);
            for (const asset of post.assets) {
              compilation.fileDependencies.add(asset.sourcePath);
            }
          }

          const emitText = (filename, content) => {
            const source = new sources.RawSource(content);
            if (compilation.getAsset(filename)) {
              compilation.updateAsset(filename, source);
            } else {
              compilation.emitAsset(filename, source);
            }
          };

          const emitBuffer = (filename, buffer) => {
            const source = new sources.RawSource(buffer);
            if (compilation.getAsset(filename)) {
              compilation.updateAsset(filename, source);
            } else {
              compilation.emitAsset(filename, source);
            }
          };

          emitText('index.html', renderHomePage({ posts, cssFiles, jsFiles }));
          emitText('404.html', renderNotFoundPage({ cssFiles, jsFiles }));
          emitText('sitemap.xml', renderSitemap(posts));
          emitText('robots.txt', renderRobotsTxt());

          for (let i = 0; i < posts.length; i += 1) {
            const post = posts[i];
            const nextPost = i > 0 ? posts[i - 1] : null;
            const prevPost = i < posts.length - 1 ? posts[i + 1] : null;

            emitText(
              `posts/${post.slug}/index.html`,
              renderPostPage({ post, prevPost, nextPost, cssFiles, jsFiles })
            );

            for (const asset of post.assets) {
              const buffer = await fs.readFile(asset.sourcePath);
              emitBuffer(asset.outputPath, buffer);
            }
          }
        }
      );
    });
  }
}
