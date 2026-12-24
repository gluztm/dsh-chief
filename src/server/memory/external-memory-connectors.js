/**
 * external-memory-connectors.js — Facade barrel re-exporting all 39 connector symbols.
 *
 * Split into flat sibling modules (zero child_process imports, strictly acyclic):
 *   - extmem-mcp-connector.js
 *   - extmem-http-connector.js
 *   - extmem-markdown-vault.js
 *   - extmem-builtin-format.js
 *   - extmem-builtin-crud.js
 *   - extmem-discovery.js
 */
export {
  buildAuthHeaders,
  clearMcpSessionCache,
  resolveMcpTools,
  mcpPrefetch,
  mcpSyncTurn,
  mcpRetract,
  mcpProbe,
} from './extmem-mcp-connector.js'

export {
  httpPostJson,
  chiefHttpPrefetch,
  chiefHttpPostEvent,
  chiefHttpProbe,
} from './extmem-http-connector.js'

export { markdownVaultPrefetch } from './extmem-markdown-vault.js'

export {
  MAX_MEMORY_INDEX_LINES,
  EXT_MEM_CATEGORIES,
  inferMemoryCategory,
  extractMemoryKeywords,
  computeMemoryVitality,
  defaultChiefMemoryDir,
  defaultChiefMemoryFile,
  sanitizeMemoryProjectKey,
  workspaceChiefMemoryFile,
  resolveSafeProjectKey,
} from './extmem-builtin-format.js'

export {
  listBuiltinMemoryItems,
  addBuiltinMemoryItem,
  updateBuiltinMemoryItem,
  archiveBuiltinMemoryItem,
  restoreBuiltinMemoryItem,
  rollbackBuiltinMemoryItem,
  reinforceBuiltinMemoryItems,
  applyBuiltinMemoryDecay,
  readBuiltinMemorySourceEvidence,
  rebuildBuiltinMemoryIndex,
  removeBuiltinMemoryItem,
  builtinMarkdownPrefetch,
  builtinMarkdownSyncTurn,
} from './extmem-builtin-crud.js'

export {
  probeLocalOllamaEmbedding,
  computeLocalEmbeddingScores,
  discoverLocalMemorySources,
  importMemoriesFromSource,
} from './extmem-discovery.js'
