import * as runtime from "react/jsx-runtime";
import { localized } from "./translate";
export { Fragment, type JSX } from "react/jsx-runtime";
export const jsx: typeof runtime.jsx = (type, p, key) =>
  runtime.jsx(type, localized(type, p), key);
export const jsxs: typeof runtime.jsxs = (type, p, key) =>
  runtime.jsxs(type, localized(type, p), key);
