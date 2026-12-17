export const name = 'short-output-guard';

const MIN_CHARS = 10;
const OUTPUT_RE = /^(?:Write-Output|Write-Host|echo)\b(.*)$/is;
const HINT = '空转调用被拦截：pwsh 只执行了短的 Write-Output/Write-Host/echo（去引号、空白后不足 10 个字符），没有推进任何事。这不是动作。请直接做下一步实事：读/改文件、跑一条有结果的命令，或换合适的工具。';

/** 按不在引号内的 ; 和换行拆语句。 */
function splitStatements(command) {
  const out = [];
  let cur = '';
  let quote = null;
  for (let i = 0; i < command.length; i++) {
    const ch = command[i];
    if (quote) {
      cur += ch;
      if (ch === quote) {
        if (command[i + 1] === quote) { cur += command[i + 1]; i++; } else quote = null;
      }
      continue;
    }
    if (ch === "'" || ch === '"') { quote = ch; cur += ch; continue; }
    if (ch === ';' || ch === '\n' || ch === '\r') { out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim()).filter(Boolean);
}

/** 命中返回去引号空白后的文本；不命中/放行返回 null。 */
export function idleOutputText(command) {
  if (typeof command !== 'string') return null;
  const stmts = splitStatements(command);
  if (stmts.length !== 1) return null;
  const m = OUTPUT_RE.exec(stmts[0]);
  if (!m) return null;
  const rest = m[1] || '';
  if (/[|>]|\$\(/.test(rest)) return null;
  const text = rest.replace(/['"`]/g, '').replace(/\s+/g, '');
  if ([...text].length >= MIN_CHARS) return null;
  return text;
}

export function apply(ctx) {
  ctx.on('tools/pre-execute', async (exec, next) => {
    try {
      if (exec && exec.name === 'pwsh') {
        const args = exec.arguments;
        const command = args && typeof args === 'object' ? args.command : undefined;
        const text = idleOutputText(command);
        if (text !== null) {
          ctx.logger?.warn?.(`[short-output-guard] 拦截空转 pwsh（去引号空白后 ${[...text].length} 字）`);
          return { kind: 'deny', reason: HINT };
        }
      }
    } catch {
      // 判定出错一律放行，不影响正常工具调用
    }
    return next();
  });
  ctx.logger?.info?.('[short-output-guard] loaded');
}
