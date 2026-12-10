# cn3h5.github.io

个人站点与学习资料库。纯静态：HTML + CSS + 原生 JavaScript，没有框架、没有构建步骤、没有运行时依赖。

## 站点形态

| 部分 | 做法 |
| --- | --- |
| 托管 | GitHub Pages，`main` 分支根目录，`Deploy from a branch` |
| 页面 | 单个 `index.html`，三个视图 `?view=introduction` / `study-files` / `updates` |
| 路由 | `history.pushState` + `popstate`，切换视图不刷新；也兼容 `#study-files` |
| 样式 | 一份 `style.css`，`min()` 计算列宽，`details` 使用原生折叠动画 |
| 数据 | `study-files.json` 由 Jekyll 的 Liquid 在构建时扫描 `studyfile/` 生成路径数组 |
| 分类 | 课程目录写在 `script.js` 的 `columns` 里；文件的目录名匹配课程名或课程号 |
| 兜底 | 直接用 `file://` 打开时浏览器读不到索引，改用目录选择器，路径存 `localStorage` |

```
index.html          页面骨架与三个视图
style.css           全部样式
script.js           视图切换、资料索引解析、搜索/筛选/排序
study-files.json    Liquid 模板（Pages 构建时变成文件路径数组）
studyfile/          学习资料，按「类别/课程 (课程号)/文件」存放
assets/             背景图
tools/serve.mjs     本地预览服务
favicon.svg         站点图标
```

## 本地预览

```powershell
node tools/serve.mjs
```

打开 <http://127.0.0.1:8787/>。普通静态服务器会把 `study-files.json` 里的 Liquid 模板原样吐出来，
所以直接双击 `index.html` 只能靠手动选文件夹；这个脚本会像 GitHub Pages 一样扫描 `studyfile/`
再返回 JSON，本地看到的就是线上效果。

## 上传资料

见 `UPLOAD.md`（本地文件，不提交）。

## 维护要点

- 新增课程：在 `script.js` 的 `columns` 里加一行 `["课程名", "课程号"]`，再在 `studyfile/`
  下建同名文件夹（`课程名 (课程号)`）。
- 新资料放进对应课程文件夹即可，Pages 构建后自动出现在列表里；页面会带缓存校验请求索引，
  不需要强刷。
- 背景图：`assets/background-1600.webp`（窄屏）与 `assets/background-2560.webp`（1600px 以上），
  由原始照片压缩而来。
