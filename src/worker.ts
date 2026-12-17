import { parse } from "./parser";
self.onmessage = async ({ data }: MessageEvent<File>) => {
  try {
    if (data.size > 8 * 1024 * 1024) throw Error();
    self.postMessage(parse(await data.text()));
  } catch {
    self.postMessage(null);
  }
};
