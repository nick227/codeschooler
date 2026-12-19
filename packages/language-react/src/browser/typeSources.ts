// Loaded only when the compiler checks React code.
import reactPackage from '../../node_modules/@types/react/package.json?raw'
import reactIndex from '../../node_modules/@types/react/index.d.ts?raw'
import reactGlobal from '../../node_modules/@types/react/global.d.ts?raw'
import reactJsxRuntime from '../../node_modules/@types/react/jsx-runtime.d.ts?raw'
import reactDomPackage from '../../node_modules/@types/react-dom/package.json?raw'
import reactDomIndex from '../../node_modules/@types/react-dom/index.d.ts?raw'
import reactDomClient from '../../node_modules/@types/react-dom/client.d.ts?raw'
import propTypesPackage from '../../node_modules/@types/prop-types/package.json?raw'
import propTypesIndex from '../../node_modules/@types/prop-types/index.d.ts?raw'

/** Keyed by the virtual paths in REACT_TYPE_FILES; types.test.ts checks they match. */
export const typeSources: Record<string, string> = {
  '/node_modules/@types/react/package.json': reactPackage,
  '/node_modules/@types/react/index.d.ts': reactIndex,
  '/node_modules/@types/react/global.d.ts': reactGlobal,
  '/node_modules/@types/react/jsx-runtime.d.ts': reactJsxRuntime,
  '/node_modules/@types/react-dom/package.json': reactDomPackage,
  '/node_modules/@types/react-dom/index.d.ts': reactDomIndex,
  '/node_modules/@types/react-dom/client.d.ts': reactDomClient,
  '/node_modules/@types/prop-types/package.json': propTypesPackage,
  '/node_modules/@types/prop-types/index.d.ts': propTypesIndex,
}
