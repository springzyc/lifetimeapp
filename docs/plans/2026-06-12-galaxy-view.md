# 生命螺旋星系视图 — 实施计划

> 设计背景见 `docs/产品诊断与优化建议-202606.md` 第四节后的主页 3D 重设计讨论。
> 核心主张：把"垂直时间轴 + 散布球体"重组为"从出生核心向外旋开的螺旋星系"，
> 让每个用户的人生数据生成独一无二的星系形状。

## 原则

- **功能不减**：以 `viewMode: 'axis' | 'galaxy'` 视图开关上线，旧轴视图保持默认且零改动风险。
- **不动数据**：节点存储的 `position`（轴布局）保持不变；星系坐标渲染时从
  `year / userAge / lat / lng` 动态计算，无迁移、无 DB 变更。
- 布局是纯函数，可单测。

## 坐标设计

```
t        = year - birthYear            （出生 = 0）
lifespan = max(currentYear - birthYear, 15)
r(t)     = CORE_R + (t / lifespan) * (MAX_R - CORE_R)   // 出生在核心，今天在最外缘
θ(t)     = t / YEARS_PER_TURN * 2π                      // 一圈 = 12 年
基准点    = (cosθ·r, GALAXY_Y, sinθ·r)                   // XZ 平面螺线，Y 为星系盘面
地理偏移  = tanh 软钳制（同 geoToScene）→ 径向 ±1.65 / 盘面厚度 ±1.35
抖动     = lat/lng 小数部分派生（确定性）→ 切向/径向/Y 微偏移，同城同年不重叠
未来节点  = t > lifespan 自然落在螺线外延的"未来臂"上（时间胶囊/沙盘节点天然适配）
```

常量：`CORE_R=4.5, MAX_R=26, YEARS_PER_TURN=12, GALAXY_Y=40, FUTURE_YEARS=12`。
birthYear 推断：`min(node.year - node.userAge)`，不依赖 onboarding profile。

## 阶段一：原型（本次实现）

| # | 改动 | 文件 |
|---|------|------|
| 1 | 布局纯函数：`inferBirthYear` / `galaxyPosition` / `spiralPoints` | `src/lib/galaxyLayout.ts`（新） |
| 2 | store 加 `viewMode` + `setViewMode`（默认 'axis'） | `src/store/useLifeMapStore.ts` |
| 3 | 节点按视图模式定位 + **react-spring 位置弹簧 → 切换时全场节点平滑变形飞行** | `CityNode.tsx` / `CityNodes.tsx` |
| 4 | 生命之线 / 关联线 / 飞越相机适配星系坐标 | `LifeThread.tsx` / `ConnectionTrails.tsx` / `FlyoverCamera.tsx` |
| 5 | 星系核：金色亮核 + Fresnel 光晕 + 点光源 + 呼吸 | `GalaxyCore.tsx`（新） |
| 6 | 螺旋臂：过去臂引导线（暖→冷渐变星尘 ~1600 粒）+ 未来臂（暗紫虚线） | `GalaxySpiralArm.tsx`（新） |
| 7 | 视图切换运镜：相机/控制目标平滑飞到星系俯瞰位（仰角 ~33°） | `GalaxyCameraRig.tsx`（新） |
| 8 | 场景按模式装配：轴专属组件（TimeAxis/EraGradient/EmptyYearNebula/EmotionalTerrain/BranchTrails）仅轴模式渲染 | `LifeMapCanvas.tsx` |
| 9 | 顶部「✦ 星图 / 🌀 星系」切换胶囊 | `ViewModeToggle.tsx`（新）+ `page.tsx` |

**原型已知边界**（不影响轴模式）：
- 搜索/章节点击的 cameraTargetPosition 仍用轴坐标 → 星系模式下飞错位置（阶段二修）
- 分支轨迹（平行人生）位置烘焙在轴布局上 → 星系模式暂隐藏
- EmptyYearNebula 暗尘带未映射到螺线（阶段二）

## 阶段二：体验完善

1. **创世开场**：进入星系模式 / 每日首开 → 黑场 → 核心奇点 → 螺线粒子按年序点亮生长（2.5s）→ 相机压低到 33°。
2. **点亮一颗星**：新增记忆 → 星尘汇聚 → 过曝白闪 + Bloom 脉冲 → 落位旋臂 + 涟漪。
3. cameraTargetPosition 改为按 viewMode 计算（搜索/章节跳转修正）。
4. 空白年份暗尘带映射到螺线段；点击预填年份。
5. 「现在」彗星光标：旋臂最外端的高亮标记 + 拖尾。
6. 分支轨迹星系化：分支从锚点节点沿切向甩出幽灵臂。

## 阶段三：下潜与传播

1. 天文馆模式：双击年份 → 俯冲入臂内仰望该年星座（zoom 语义：星系→旋臂→天文馆→节点）。
2. 螺旋小地图（替代直线 minimap）。
3. 飞越录像 / 明信片 / 分享页默认采用星系视角构图。
4. 灰度后将 galaxy 设为默认视图。

## 验证

- `npx tsc --noEmit` 通过
- 轴模式回归：默认行为与现状完全一致
- 星系模式手测：切换变形动画、节点选中/悬停/拖拽、飞越录像、关联线
