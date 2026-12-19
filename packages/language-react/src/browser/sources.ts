// Loaded only for React work. Relative paths reach the installed packages
// directly, because their package.json exports do not list these files.
import react from '../../node_modules/react/umd/react.production.min.js?raw'
import reactDom from '../../node_modules/react-dom/umd/react-dom.production.min.js?raw'

export const sources = { react, reactDom }
