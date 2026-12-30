// Storybook 11 with the Next.js framework (Stage 0 TG8, spec 9.6). Stories live next to the code
// as src/**/*.stories.tsx. Plain JavaScript, like vitest.config.js, so the package's TypeScript
// program needs no Node types.

/** @type {import('@storybook/nextjs').StorybookConfig} */
const config = {
  framework: { name: '@storybook/nextjs', options: {} },
  stories: ['../src/**/*.stories.tsx'],
  core: { disableTelemetry: true },
  typescript: { reactDocgen: false },
  // Storybook would have its page minified with html-minifier-terser, which is left out for its open
  // advisories (`overrides` in pnpm-workspace.yaml).
  webpackFinal: (webpack) => {
    for (const plugin of webpack.plugins ?? []) {
      if (plugin?.constructor.name === 'HtmlWebpackPlugin') plugin.options.minify = false;
    }
    return webpack;
  },
};

export default config;
