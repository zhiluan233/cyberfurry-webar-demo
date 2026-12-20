# VRMA 动画目录

把 VRM Animation 文件放到这里，并在 `public/config/character.json` 的 `animations` 中配置：

- `idle`：`./assets/animation/idle.vrma`（待机，不出现在步态下拉列表）
- `walk`：`./assets/animation/walk_liuan.vrma`（VRMA 走）
- `run`：`./assets/animation/run.vrma`（VRMA 跑，可选）
- `jump`：`./assets/animation/jump.vrma`（跳跃）

`animations` 支持自由增减任意 VRMA 步态（除 `idle` 外均会自动出现在步态选择顶部），每个动作支持：

- `url`：相对路径（以 `./` 开头，例如 `./assets/animation/walk_liuan.vrma`）
- `label`：下拉框显示名称（可选）
- `loop`：是否循环
- `fadeSeconds`：淡入淡出时长（秒）
- `speedScale`：动画播放倍速（默认 `1.0`）
- `moveSpeedMultiplier`：非根位移模式下的角色移动速度倍率（可选）
- `rootmotion`：设为 `true` 时启用根位移驱动，屏蔽内置移动速度，以 VRMA 的 `hips` 水平位移作为角色移动依据

仓库没有附带第三方动画文件。动画缺失时，Demo 会自动回退到内置程序化姿态。
