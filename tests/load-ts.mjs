import ts from "typescript"
import { read } from "./english-scan.mjs"

// Memuat modul TypeScript tanpa build; import diganti dengan nilai dari `fakes`
export const loadTs = async (path, fakes = {}) => {
  const key = `fakes_${Math.random().toString(36).slice(2)}`
  globalThis[key] = fakes
  const source = (await read(path)).replace(/^import [\s\S]*? from "[^"]+"\n/gm, "")
  const names = Object.keys(fakes)
  const head = names.length ? `const { ${names.join(", ")} } = globalThis.${key}\n` : ""
  const { outputText } = ts.transpileModule(head + source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}#${key}`)
}
