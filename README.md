# dsh-short-output-guard

空转工具拦截：模型偶尔会用 `pwsh` 执行只包含 `Write-Output` / `Write-Host` / `echo` 且内容很短的命令（例如只打印 `ok`），这类调用不推进任何事，却会留在上下文里诱导后续再次空转。本插件在工具执行前钩子 `tools/pre-execute` 拦下这种调用，返回 deny 和提示，不真正执行。

## 判定规则

- 只针对 `pwsh` 工具；`command` 拆语句后只有一条，且首词是 `Write-Output` / `Write-Host` / `echo`（大小写不敏感）。
- 参数去掉引号和空白后 Unicode 码点数小于 10 → `deny`。
- 多语句、管道、重定向、`$(` 保守放行。

## 文件

- `lib\index.js` — 判定与钩子；`cordis.patch.yml` — 插件声明。

## 安装（本地 bundle）

1. 把本目录复制到 `$DSH_HOME\plugins\<包名>\`（`DSH_HOME` 是 DSH 数据根，默认 `~/.dsh`）。
2. 编辑 `$DSH_HOME\profiles\<profile>\package.json`：
   - `dependencies` 加一项：`"<package.json 里的 name>": "link:../../plugins/<包名>"`；
   - `dsh.profile.bundles` 数组加 `"<package.json 里的 name>"`。
3. 在 profile 的 `node_modules` 下建目录链接（Windows 用 `mklink /J`）：
   - 包名是 `@local/xxx` 时，链接放 `node_modules\@local\xxx`；
   - 包名没有 scope 时，链接放 `node_modules\<包名>`。
4. 重启 DSH。日志里看到插件加载行即生效。

卸载：删掉 package.json 里的两处声明 → 删目录链接 → 删 `plugins\<包名>` → 重启。

## 许可

MIT
