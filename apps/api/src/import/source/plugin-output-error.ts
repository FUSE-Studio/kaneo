/** A plugin import source returned data that doesn't fit the import model. */
export class PluginOutputError extends Error {
  override name = "PluginOutputError";
}
