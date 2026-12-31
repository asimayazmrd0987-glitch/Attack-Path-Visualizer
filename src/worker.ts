import { parse } from "./parser";
self.onmessage = async ({ data }: MessageEvent<File>) => {
  try {
    if (data.size > 8388608)
      throw Error("File exceeds 8 MiB. Choose a smaller export.");
    self.postMessage(parse(await data.text()));
  } catch (e) {
    self.postMessage({
      error: e instanceof Error ? e.message : "Cannot read this file.",
    });
  }
};
