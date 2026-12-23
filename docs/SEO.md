# BX SEO 2.0：搜索入口与发布检查

## 第一阶段：可发现、可索引、可验证

1. 改动前按 AGENTS.md 检查工作树，按需运行 `npm run seo:check` 对照已发布版本。它只抽样访问线上 robots、Sitemap 与规范页；可用 `-- --site https://example.com` 指定受控站点，不会推送网址。
2. 运行 `npm run verify:full`。其中 `smoke:dist` 在全站构建之后自动执行 `seo:audit`，和部署使用相同入口。想单独重跑时先确认 dist 不是旧版本。
3. 如需核对网址，执行：

   ```sh
   mkdir -p .task-artifacts
   npm run seo:audit -- --report .task-artifacts/seo.json
   ```

   报告的 rows 为公开页面，depth 表示从首页沿静态链接经过站点地图页面的最短距离；null 要人工检查。migrations 来自笔记的 formerBlogSlug，不根据历史统计猜测。标题、正文 H1、description、canonical、robots、hreflang、JSON-LD 和迁移链校验失败会使构建失败；重复元数据、旧内链和站内不可达页面为复查提示。此检查不是 Google 索引或富媒体结果认证。

### 旧文章迁移

旧页仍提供到正确笔记的即时跳转、普通链接与目标 canonical，自身 noindex；新页必须出现在 Sitemap 并自指。GitHub Pages 上的 HTML 跳转不是 HTTP 301。可在受控边缘层把报告中的 from、to 对应成逐条永久重定向，先确认目标为 200，无循环、跨语言或多跳，再发布。保留静态回退。详见 [EDGE_SETUP.md](EDGE_SETUP.md)。

不对 /blog/ 整段做通配重定向。不要把没有等价内容的历史 404 批量导回首页，也不要为降低排除数取消搜索页、标签页和旧地址的 noindex。用网址检查工具核实具体的 403 和 Google 选择的规范网址。

## 第二阶段：小范围验证点击变化

博客与笔记都支持可选 Frontmatter：

```yaml
title: "梯度下降"
seoTitle: "梯度下降算法图解：学习率、收敛与六种优化器对比"
seoDescription: "旋转三维损失曲面，调整学习率，观察不同优化器的迭代路径。"
```

不填就使用 title、description。不手写站名后缀。搜索和分享标签使用覆盖值；正文、目录、RSS、结构化 headline 仍按原题。搜索引擎可能另选展示文案。新英文文章按内容独立撰写，不为未翻译的页面虚构语言版本。

- 首批：Dify 工作流、英文 Qwen 推理实测、BitTorrent 笔记；交互组为梯度下降、自注意力、反向传播、GMM。其余页面不批量改题。交互文章末尾的两个推荐位优先按已发布的 slug 关联，不按共享封面推断主题。
- 上线当天：记录提交、正式网址和修改前后标题。检查正式 HTML 和新旧链接。确认部署或通知成功与确认收录是不同步骤。
- 7 天后：在 Search Console 逐条抽查重点迁移的旧、新 URL、抓取时间及 Google 规范网址，并按 Sitemap 筛选。保留重要未收录 URL 的原因明细。
- 28 天后：按相同国家、设备及查询对比上线前后完整周期，优先看相近排名下的点击与 CTR。新文和刚迁移的页面单列；展示量不足时延长窗口。不要仅按全站均值归因。
- 后续选题：先基于实际查询验证是否需要新的学习路线。移动端按模板复查真实用户核心网页指标与交互可用性，不根据搜索点击率直接判定加载性能。

参考：[网址迁移](https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes) · [标题链接](https://developers.google.com/search/docs/appearance/title-link) · [面包屑](https://developers.google.com/search/docs/appearance/structured-data/breadcrumb) · [网页索引报告](https://support.google.com/webmasters/answer/7440203?hl=zh-Hans)
