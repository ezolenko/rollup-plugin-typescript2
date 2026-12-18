import { expect, jest, test } from "@jest/globals";
import * as fs from "fs-extra";
import * as path from "path";
import { genBundle } from "./helpers";

jest.setTimeout(15000);

test.each([false, true])("integration - invalidate ambient diagnostics (with import: %s)", async (withImport) => {
  const tempDir = path.resolve(__dirname, "__temp");
  await fs.ensureDir(tempDir);
  const testDir = await fs.mkdtemp(path.join(tempDir, "ambient-cache-"));
  const input = path.join(testDir, "index.ts");
  const tsconfig = path.join(testDir, "tsconfig.json");
  const declaration = path.join(testDir, "types.d.ts");
  const valid = "declare function greet(name: string): string;";
  const invalid = "declare function greet(code: number, extra: boolean): string;";
  const build = () => genBundle({ input, tsconfig, testDir });

  try {
    await fs.writeFile(input, withImport
      ? 'import { prefix } from "./helper";\nexport const message = greet(prefix);'
      : 'export const message = greet("world");');
    if (withImport) {
      await fs.writeFile(path.join(testDir, "helper.ts"), 'export const prefix = "world";');
    }
    await fs.writeJson(tsconfig, {
      compilerOptions: { strict: true, module: "ESNext", rootDir: ".", types: [] },
      include: ["*.ts"],
    });

    await fs.writeFile(declaration, valid);
    await build();
    await build();

    await fs.writeFile(declaration, invalid);
    await expect(build()).rejects.toThrow("Expected 2 arguments, but got 1.");

    await fs.writeFile(declaration, valid);
    await expect(build()).resolves.toBeDefined();
  } finally {
    await fs.remove(testDir);
  }
});
