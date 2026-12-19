/**
 * Module names learners may import. Each maps to a part of the React build
 * the runtime loads; any other package import is still an error.
 */
export const REACT_MODULE_SPECIFIERS = ['react', 'react/jsx-runtime', 'react-dom', 'react-dom/client'] as const
export type ReactModuleSpecifier = (typeof REACT_MODULE_SPECIFIERS)[number]

/** The global that holds the modules, keyed by specifier. */
export const REACT_MODULES_GLOBAL = '__ct_react_modules'

export function isReactModuleSpecifier(specifier: string): specifier is ReactModuleSpecifier {
  return (REACT_MODULE_SPECIFIERS as readonly string[]).includes(specifier)
}


/**
 * Named exports of each module, for the project linker, which needs them
 * listed. modules.test.ts checks them against the React build.
 */
export const REACT_MODULE_EXPORTS: Record<ReactModuleSpecifier, readonly string[]> = {
  react: [
    'Children', 'Component', 'Fragment', 'Profiler', 'PureComponent', 'StrictMode', 'Suspense', 'cloneElement',
    'createContext', 'createElement', 'createFactory', 'createRef', 'forwardRef', 'isValidElement', 'lazy', 'memo',
    'startTransition', 'useCallback', 'useContext', 'useDebugValue', 'useDeferredValue', 'useEffect', 'useId',
    'useImperativeHandle', 'useInsertionEffect', 'useLayoutEffect', 'useMemo', 'useReducer', 'useRef', 'useState',
    'useSyncExternalStore', 'useTransition', 'version',
  ],
  'react/jsx-runtime': ['Fragment', 'jsx', 'jsxs'],
  'react-dom': ['createPortal', 'createRoot', 'flushSync', 'hydrateRoot', 'version'],
  'react-dom/client': ['createRoot', 'hydrateRoot'],
}

/**
 * ES module sources for the project linker. Each reads its module from the
 * table the React bootstrap fills, when the module is first imported.
 */
export function reactLinkerModules(): Record<ReactModuleSpecifier, string> {
  const modules = {} as Record<ReactModuleSpecifier, string>
  for (const specifier of REACT_MODULE_SPECIFIERS) {
    // The linker wraps each module in a function with its own `module`, so use another name.
    const lines = [`const reactModule = globalThis.${REACT_MODULES_GLOBAL}[${JSON.stringify(specifier)}];`, 'export default reactModule;']
    for (const name of REACT_MODULE_EXPORTS[specifier]) lines.push(`export const ${name} = reactModule.${name};`)
    modules[specifier] = lines.join('\n')
  }
  return modules
}
