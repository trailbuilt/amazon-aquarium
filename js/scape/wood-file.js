// Loads the baked driftwood. It travels as text (gzip, base64) in wood-data.js, written by tools/pack-wood.mjs, because some hosts
// do not serve binary files to every visitor.
export async function woodFile() {
  const { default: text } = await import('./wood-data.js'), raw = atob(text), bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
