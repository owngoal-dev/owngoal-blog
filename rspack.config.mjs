import path from 'node:path';
import { rspack } from '@rspack/core';
import { BlogSsgPlugin } from './scripts/blog-ssg-plugin.mjs';

export default (env, argv) => {
  const isDev = argv?.mode === 'development';

  return {
    mode: isDev ? 'development' : 'production',
    entry: {
      site: './src/client/main.js',
    },
    output: {
      path: path.resolve('dist'),
      publicPath: '/',
      filename: isDev ? 'assets/[name].js' : 'assets/[name]-[contenthash:10].js',
      cssFilename: isDev ? 'assets/[name].css' : 'assets/[name]-[contenthash:10].css',
      clean: true,
    },
    devtool: false,
    performance: { hints: false },
    experiments: { css: true },
    resolve: { extensions: ['.js', '.mjs'] },
    module: {
      rules: [
        {
          test: /\.js$/,
          exclude: /node_modules/,
          loader: 'builtin:swc-loader',
          options: {
            jsc: {
              parser: { syntax: 'ecmascript' },
            },
          },
        },
        {
          test: /\.css$/,
          type: 'css',
          use: [
            {
              loader: 'postcss-loader',
              options: { postcssOptions: { plugins: ['@tailwindcss/postcss'] } },
            },
          ],
        },
        {
          test: /\.(woff2?|ttf|otf)$/,
          type: 'asset/resource',
          generator: {
            filename: 'assets/[name]-[contenthash:10][ext]',
          },
        },
      ],
    },
    plugins: [
      new rspack.CopyRspackPlugin({
        patterns: [{ from: 'public', to: '.' }],
      }),
      new BlogSsgPlugin({
        postsDir: path.resolve('content/posts'),
        includeDrafts: isDev || Boolean(env?.drafts),
      }),
    ],
    optimization: {
      minimizer: [
        new rspack.SwcJsMinimizerRspackPlugin({ extractComments: false }),
        new rspack.LightningCssMinimizerRspackPlugin(),
      ],
    },
    devServer: {
      static: 'public',
      hot: false,
      liveReload: true,
      port: 5173,
      watchFiles: ['content/posts/**/*', 'src/templates/**/*', 'src/content/**/*'],
    },
  };
};
