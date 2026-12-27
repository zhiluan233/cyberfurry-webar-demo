/** Files from iOS Files and Android document providers can have an empty or generic MIME. */
export async function checkModelContainer(blob: Blob): Promise<void> {
  const header = new DataView(await blob.slice(0, 12).arrayBuffer());
  if (header.byteLength !== 12 || header.getUint32(0, true) !== 0x46546c67 ||
      header.getUint32(4, true) !== 2 || header.getUint32(8, true) !== blob.size) {
    throw new Error('请选择完整的 VRM 模型或含 VRM 信息的 GLB 文件');
  }
}
