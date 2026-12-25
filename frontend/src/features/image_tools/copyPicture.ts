/** Puts a picture on the clipboard as PNG, the only image type browsers write there. */
export async function copyPicture(url: string): Promise<void> {
  const image = new Image();
  // The picture comes from the app's file server, another origin than the page.
  image.crossOrigin = "anonymous";
  image.src = url;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  canvas.getContext("2d")?.drawImage(image, 0, 0);
  const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!png) throw new Error("The picture could not be encoded");
  await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
}
