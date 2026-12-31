// Vite's `?raw` imports: a file's text. Only the tests' seed files come in this way.
declare module '*?raw' {
  const text: string;
  export default text;
}
