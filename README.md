# cn3h5.github.io

个人站点与学习资料库

## 本地预览

```powershell
node tools/serve.mjs
```
打开 <http://127.0.0.1:8787/>

更新手记预览：运行 `node tools/serve.mjs --updates-demo`，打开 <http://127.0.0.1:8787/>。

## 上传资料

见 `UPLOAD.md`

## 维护内容

- 新增课程：在 `script.js` 的 `columns` 里加一行 `["课程名", "课程号"]`，再在 `studyfile/`
  下建同名文件夹（`课程名 (课程号)`）。
- 新资料放进对应课程文件夹即可，Pages 构建后自动出现在列表里。
- 新增歌曲：在 `Music` 下建一个 `.md` 文件（一个文件一首歌），格式参考 [天之驕女](Music/天之驕女.md)。
- 封面：放在 `Music/Albums/`，Markdown 里只写文件名，例如 `封面：BiHeart.webp`。
- Updates：每条动态一个 `Daily/` 子文件夹，内放图片和 `post.md`。填写方式见 [Daily 发帖说明](Daily/README.md)。
