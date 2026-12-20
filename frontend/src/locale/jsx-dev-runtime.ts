import * as runtime from "react/jsx-dev-runtime";
import { localized } from "./translate";
export { Fragment, type JSX } from "react/jsx-dev-runtime";
export const jsxDEV: typeof runtime.jsxDEV = (type, p, ...rest) =>
  runtime.jsxDEV(type, localized(type, p), ...rest);
