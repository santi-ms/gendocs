// High-level entry points
export { runInit, type RunInitOptions } from "./run/init";
export { runUpdate, type RunUpdateOptions } from "./run/update";
export type { RunResult } from "./run/types";

// Configuration helpers
export { loadConfig, writeConfig, ConfigError, CONFIG_FILENAME } from "./lib/config";

// Language detection
export { detectRepoLanguage } from "./lib/detect-language";

// LLM
export {
  createLlmClient,
  type LlmClient,
  type LlmMode,
  type DocGenerationRequest,
  type DocGenerationResult,
  type DocGenerationUsage,
} from "./llm/client";

// Logging
export { createLogger, type Logger, type LogMode } from "./lib/logger";
