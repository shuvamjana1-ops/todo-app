const LEVEL_PRIORITY = {
  silent: 0,
  error: 1,
  info: 2,
  debug: 3,
};

/**
 * Create a lightweight level-filtered logger.
 */
export function createLogger(level = "info") {
  const threshold = LEVEL_PRIORITY[level] ?? LEVEL_PRIORITY.info;

  function write(method, tag, message, meta) {
    const line = meta
      ? `${new Date().toISOString()} [${tag}] ${message} ${JSON.stringify(meta)}`
      : `${new Date().toISOString()} [${tag}] ${message}`;
    console[method](line);
  }

  return {
    error(message, meta) {
      if (threshold >= LEVEL_PRIORITY.error) write("error", "ERROR", message, meta);
    },
    info(message, meta) {
      if (threshold >= LEVEL_PRIORITY.info) write("log", "INFO", message, meta);
    },
    debug(message, meta) {
      if (threshold >= LEVEL_PRIORITY.debug) write("log", "DEBUG", message, meta);
    },
  };
}
