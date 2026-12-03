# 3D Mechanical Showcase

纯 Three.js 程序化建模的机械 / 工业场景展示，**无需任何外部模型、贴图或字体**，双击 HTML 即可运行。

## 作品

| 文件 | 内容 | 特点 |
|---|---|---|
| `v8-engine.html` | V8 发动机 3D 展示（初版） | 90° V 型、曲柄滑块运动学、拆解、点击信息 |
| `v8-hi.html`  | V8 发动机（结构精修版） | 工字截面连杆、三道活塞环、半圆平衡块、椭圆凸轮、16 气门 |
| `v8-pro.html` | V8 发动机（工业 UI 版） | 参数横幅、动力总成清单逐项拆解、技术档案 + 性能曲线 |
| `ea839.html` | 保时捷 EA839 3.0T V6 | Hot-V 单涡轮布局、水冷中冷器、24 气门、拆解发光 |
| `steel-plant-3d.html` | 钢厂数字孪生可视化 | 全流程炼钢、9 组件分层拆解、Bloom 后处理、实时参数面板 |

## 技术要点

- **Three.js r150 / r160**（经典 UMD 或 importmap，无构建工具）
- 所有几何体由代码程序化拼装（Box / Cylinder / Torus / Extrude 等）
- 材质使用 PBR（`MeshStandardMaterial`）+ 程序生成的 equirect 环境贴图（Canvas → PMREM）
- 运动学：曲柄滑块精确解算 `d = r·cosθ + √(L² − r²sin²θ)`
- 交互：自写轨道控制（拖拽 / 滚轮 / 双指）、Raycaster 拾取、逐件拆解缓动

## 运行

直接用浏览器打开任意 `.html` 文件。首次加载需要联网获取 Three.js CDN。

## 参数调整

各文件的 `CFG` 对象集中了全部可调参数（缸径、行程、连杆长度、V 角、转速等），
`INFO` 对象存放部件说明，`MAT / BASE` 存放材质色彩与金属度。

## License

MIT
