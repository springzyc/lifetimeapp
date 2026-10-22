# 3D Gaussian Splatting 未来优化计划

> 状态：待实施 | 优先级：v2.0+ | 创建：2026-03-16

## 背景

当前 LifeMap 的 3D 飞越功能使用 Three.js 粒子系统。3D Gaussian Splatting（3DGS）可以提供照片级真实感的城市场景渲染，大幅提升飞越体验的沉浸感。

## 推荐方向

**预制城市场景方案**：为主要城市预先制作 3DGS 场景，在飞越到达城市节点时淡入展示。

优势：
- 不依赖用户上传，无隐私问题
- 可控的资源体积和加载性能
- 视觉效果统一且专业

## 实施阶段

### Phase 1：技术验证（1-2 周）

- [ ] 集成 3DGS 渲染库（推荐 `gsplat.js` 或 `@mkkellogg/gaussian-splats-3d`）
- [ ] 在 `NodeDetailCard` 中嵌入单个 `.splat` 场景作为 PoC
- [ ] 验证移动端 WebGL2 兼容性和帧率
- [ ] 测量内存占用和加载时间

**技术选型对比：**

| 库 | 体积 | 特点 |
|---|---|---|
| gsplat.js | ~50KB | 轻量，纯 WebGL2，适合嵌入 |
| @mkkellogg/gaussian-splats-3d | ~150KB | 功能完整，支持排序优化 |
| Three.js 社区插件 | 各异 | 与现有 Three.js 生态兼容 |

### Phase 2：飞越集成（2-3 周）

- [ ] 创建 `SplatScene` 组件，封装加载/渲染/释放逻辑
- [ ] 在飞越路径中，城市节点处触发 3DGS 场景淡入
- [ ] 实现场景间的平滑过渡（粒子 → 3DGS → 粒子）
- [ ] 添加 LOD（Level of Detail）策略：远处用粒子，近处切换 3DGS
- [ ] 实现按需加载 + 预加载下一个城市场景

### Phase 3：内容生产（持续）

- [ ] 选取 10-20 个热门城市的标志性场景进行 3DGS 扫描
- [ ] 建立压缩流水线：原始 → 量化 → 压缩（目标：每场景 5-15MB）
- [ ] 部署到 CDN（阿里云 OSS + CDN）
- [ ] 建立场景版本管理和更新机制

## 性能目标

| 指标 | 移动端 | 桌面端 |
|---|---|---|
| 帧率 | ≥ 30fps | ≥ 60fps |
| 场景加载 | < 3s (4G) | < 1s |
| 内存占用 | < 200MB | < 500MB |
| 单场景体积 | 5-15MB | 5-15MB |

## 降级策略

- WebGL2 不支持 → 保持当前粒子飞越
- 内存不足 → 减少高斯点数量（自动 LOD）
- 网络慢 → 先展示低精度预览，渐进加载完整场景

## 前置条件

1. 核心功能指标验证完成（用户留存、DAU）
2. 图片上传迁移到 OSS 完成
3. 飞越功能用户使用数据收集（确认值得投入）

## 参考资源

- gsplat.js: https://github.com/huggingface/gsplat.js
- Gaussian Splats 3D: https://github.com/mkkellogg/GaussianSplats3D
- 3DGS 论文: "3D Gaussian Splatting for Real-Time Radiance Field Rendering"
- Luma AI (场景扫描工具参考)
