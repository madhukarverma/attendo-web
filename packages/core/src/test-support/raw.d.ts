// Vite's `?raw` imports, used by tests to read the seed CSV files unchanged (spec 6.9).
declare module '*?raw' {
  const content: string;
  export default content;
}
