import type { Project } from "./model";
export type Saved = {
  id: number;
  name: string;
  date: number;
  format: string;
  count: number;
};
type Actions = {
  list: Saved[];
  get: Project;
  save: number;
  remove: void;
  clear: void;
};
export function db<K extends keyof Actions>(
  action: K,
  id = 0,
  p?: Project,
): Promise<Actions[K]> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("apv-local-2", 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore("projects", { autoIncrement: true });
      req.result.createObjectStore("index");
    };
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const d = req.result;
      const tx = d.transaction(
        ["projects", "index"],
        action === "list" || action === "get" ? "readonly" : "readwrite",
      );
      const projects = tx.objectStore("projects"),
        index = tx.objectStore("index");
      let result: any;
      tx.oncomplete = () => {
        d.close();
        resolve(result);
      };
      tx.onabort = () => {
        d.close();
        reject(tx.error);
      };
      if (action === "save" && p) {
        const add = projects.add(p);
        add.onsuccess = () => {
          result = add.result;
          index.add(
            {
              name: p.name,
              date: Date.now(),
              format: p.format,
              count: p.items.length,
              id: result,
            },
            result,
          );
        };
      } else if (action === "remove") {
        projects.delete(id);
        index.delete(id);
      } else if (action === "clear") {
        projects.clear();
        index.clear();
      } else if (action === "list") {
        const r = index.getAll();
        r.onsuccess = () => (result = r.result.reverse());
      } else {
        const r = projects.get(id);
        r.onsuccess = () => (result = r.result);
      }
    };
  });
}
