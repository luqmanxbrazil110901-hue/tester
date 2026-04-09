import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFile as execFileCallback } from "node:child_process";
import { promisify } from "node:util";

import { getConfig } from "@/lib/config";

const execFile = promisify(execFileCallback);

interface TargetPackerOptions {
  pythonCommand?: string;
  execFileFn?: typeof execFile;
}

export class TargetPacker {
  private readonly execFileFn: typeof execFile;
  private readonly pythonCommand: string;

  constructor(options: TargetPackerOptions = {}) {
    const config = getConfig();
    this.execFileFn = options.execFileFn ?? execFile;
    this.pythonCommand = options.pythonCommand ?? config.matcherV2PackerPython;
  }

  async packTargets(targets: string[]) {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "wallet-matcher-"));
    const inputPath = path.join(tempDir, "targets.json");
    const outputPath = path.join(tempDir, "targets.bmt2.zst");

    try {
      await fs.writeFile(inputPath, JSON.stringify({ targets }), "utf8");
      await this.execFileFn(this.pythonCommand, [
        "-m",
        "bnb_matcher.pack_targets",
        "pack",
        "--input",
        inputPath,
        "--output",
        outputPath,
      ]);

      return await fs.readFile(outputPath);
    } catch (error) {
      const detail =
        error instanceof Error && error.message
          ? error.message
          : "Unable to pack targets";
      throw new Error(`Target packer failed: ${detail}`);
    } finally {
      await fs.rm(tempDir, { force: true, recursive: true }).catch(() => undefined);
    }
  }
}
