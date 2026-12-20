export { PROJECT_LIMITS } from './limits'
export {
  normalizeProjectPath,
  dirname,
  basename,
  joinProjectPath,
  PathError,
} from './paths'
export {
  VirtualFileSystem,
  validateProjectFiles,
  VfsLimitError,
} from './vfs'
export type {
  ProjectFileEntry,
  ProjectSnapshot,
  VfsNode,
  VfsFileNode,
  VfsDirectoryNode,
} from './vfs'
export { linkProjectModules, mapLinkedLine, checkModuleSyntax, ModuleResolutionError } from './linker'
export type { ModuleSyntaxDiagnostic } from './linker'
export type { LinkResult, LinkOptions } from './linker'
export { buildPreviewDocument, buildPreview } from './preview'
export type { PreviewDocumentOptions, PreviewBuildResult } from './preview'
export { createLocalProjectDraftStore, assertValidSnapshot } from './draftStore'
export type { ProjectDraftStore } from './draftStore'
export {
  CHECKS_PREFIX,
  RESERVED_PREFIXES,
  isReservedProjectPath,
  VIRTUAL_PROJECT_SPECIFIER,
  VIRTUAL_CSS_SPECIFIER,
  VIRTUAL_TIMERS_SPECIFIER,
  assertLearnerFiles,
  buildEvaluationVfs,
  resolveProjectEvaluationSource,
  overlayProjectFiles,
  projectSnapshotBytes,
} from './project'
export type { ProjectRuntimeDefinition, ProjectRuntimeCapabilities, ProjectEvaluationSource } from './project'
export { libraryLinkerModules } from './project'
export { VIRTUAL_SERVER_SPECIFIER, VIRTUAL_SERVER_SOURCE } from './virtualServer'
export { parseStylesheet, rulesMatching, hasDeclaration, usesVar, stripCssComments } from './cssChecks'
export type { CssDeclaration, CssRule, ParsedStylesheet } from './cssChecks'
