import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

export interface StoredObject {
  hash: string;
  bytes: number;
  mediaType: string;
}

export class ObjectStoreError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = "ObjectStoreError";
  }
}

export class ObjectStore {
  constructor(private readonly root: string, private readonly maxBytes = 4 * 1024 * 1024) {}

  async put(data: Uint8Array | string, mediaType = "application/octet-stream"): Promise<StoredObject> {
    const bytes = typeof data === "string" ? Buffer.from(data) : Buffer.from(data);
    if (bytes.length > this.maxBytes) throw new ObjectStoreError("ARTIFACT_TOO_LARGE", "Artifact exceeds size limit");
    const hash = sha256(bytes);
    const path = this.path(hash);
    await mkdir(dirname(path), { recursive: true });
    try {
      const existing = await readFile(path);
      if (sha256(existing) !== hash) throw new ObjectStoreError("OBJECT_TAMPERED", `Object ${hash} is corrupt`);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      await writeFile(path, bytes, { flag: "wx", mode: 0o444 });
    }
    return { hash, bytes: bytes.length, mediaType };
  }

  async get(ref: StoredObject): Promise<Buffer> {
    const data = await this.getByHash(ref.hash);
    if (data.length !== ref.bytes) throw new ObjectStoreError("OBJECT_TAMPERED", `Object ${ref.hash} failed verification`);
    return data;
  }

  async getByHash(hash: string): Promise<Buffer> {
    const data = await readFile(this.path(hash));
    if (sha256(data) !== hash) throw new ObjectStoreError("OBJECT_TAMPERED", `Object ${hash} failed verification`);
    return data;
  }

  private path(hash: string): string {
    if (!/^[a-f0-9]{64}$/.test(hash)) throw new ObjectStoreError("INVALID_HASH", "Invalid object hash");
    return join(this.root, hash.slice(0, 2), hash.slice(2));
  }
}

const sha256 = (value: Uint8Array): string => createHash("sha256").update(value).digest("hex");
