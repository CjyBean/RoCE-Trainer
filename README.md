# RoCE Trainer · 无损网络教学实验室

[下载《RoCE 网络入门与三组配置实验》课件（PPTX，10 页）](docs/RoCE-Trainer.pptx?raw=true)

## 一、项目总体介绍

RoCE Trainer 是一个面向网络培训的**教学级离散事件仿真软件**，用浏览器图形化演示 **NFS over RoCEv2** 业务在网络拥塞下的行为，以及 ECN、DCQCN、PFC、尾丢水线等机制如何保障“无损”。

三个实验使用固定的双平面 Leaf-Spine 拓扑。学员通过华为 CE 风格交换机 CLI 和 ConnectX（CX）网卡教学命令修改配置，复现并诊断同一批 NFS 微突发读业务。

> 这是教学模型。命令仅操作浏览器内的模拟设备，仿真数值只用于解释趋势和因果关系。命令语法和数值不能直接用于生产设备配置或验收。

React + TypeScript + Vite 构建界面，离散事件仿真在 Web Worker 中执行，无需后端。

---

## 二、启动项目

### 方式一：双击启动（推荐）

在项目目录双击：

```
start.command
```

脚本会自动使用内置的 Node 运行时（`.tools/node`）安装依赖并启动，然后打开浏览器。

### 方式二：命令行

```bash
cd /Users/chenjieyang/RoCE-Trainer
export PATH="$PWD/.tools/node/bin:$PATH"
npm run dev
```

浏览器访问 <http://127.0.0.1:5173>。

> 本机没有系统 Node.js，因此 Node 22 已隔离安装在项目 `.tools/` 中，不修改系统环境。迁移项目时可使用系统 Node.js 22.12+，删除 `.tools/` 后重新 `npm install`。

## 三、实验操作

1. 从顶部选择实验。每次进入都会自动运行该实验的故障配置。切换实验、刷新或重置会清空本次练习，旧版浏览器草稿不会加载。
2. 点击拓扑设备连接单台 CE 或 CX，也可以从终端下拉框选择全部 4 台交换机或全部 8 张网卡。固定拓扑和业务保证前后可比。
3. 手动输入命令，或点击「参考命令」中的设备组切换目标并填入本实验的修复命令。按 Enter 执行，Shift + Enter 换行。多行命令中成功的行会保留，错误行会显示提示。
4. 点击「运行新配置」。每项全程指标下方会保留初始值。改动后尚未重跑时，结果属于上次运行。
5. 拖动时间轴、单步回放或选择 0.1×–100×。展开「性能曲线与关键事件」查看吞吐、队列、时延，点击曲线或筛选后的事件可暂停定位。每类筛选最多展示前 100 条记录。
6. 平均 Goodput 按全程有效交付量除以仿真时长计算，包含业务完成后的空闲时间。固定时长内交付相同数据量时，平均值可能相同。曲线与「当前 Goodput」反映采样窗口内的速率。

## 四、三个实验

### 01 PFC 丢包与修复

初始配置关闭 PFC、ECN 和 DCQCN。观察丢包及 RTO 重传，然后在「全部 CE」执行

```text
dcb pfc enable
priority 3 pfc enable
```

在「全部 CX」执行

```text
mlnx_qos -i eth0 --pfc 0,0,0,1,0,0,0,0
```

重跑后检查 PFC 暂停、丢包和 P95 操作时延。本轮微突发中，按优先级逐跳反压能在缓冲耗尽前暂停上游，避免丢包与重传。

### 02 共享缓冲与尾丢

保持 PFC 和 ECN 关闭。在 CE 上执行 `display dcb` 检查初始 dynamic Alpha 0.01，筛选丢包事件。然后在「全部 CE」执行

```text
buffer tail-drop static 16384
```

重跑后对比队列高水位、丢包与重传。动态水线随共享池剩余空间收紧，16 MiB 固定水线允许端口吸收更多突发。物理内存保持不变，持续过载仍可能丢包。

### 03 ECN 水线与时延

初始 ECN 水线为 8–32 KiB。查看 ECN 标记、CNP 反馈和 P95 时延，在 CX 上用 `display dcb` 检查 DCQCN。然后在「全部 CE」执行

```text
ecn priority 3 low-limit 1024 high-limit 2048 probability 1
```

重跑后观察 ECN/CNP 减少、P95 时延下降和吞吐曲线变化，同时确认丢包与重传仍为零。过低的标记门限会让发送端频繁降速，过高则可能让队列积压。

## 五、CLI 教学子集

### 华为 CE 交换机

```text
display current-configuration
display dcb
display qos queue statistics

dcb ecn enable
ecn priority 3 low-limit 64 high-limit 256 probability 1

dcb pfc enable
priority 3 pfc enable
pfc xoff 256 xon 96

buffer port 512
buffer shared 8192
buffer tail-drop dynamic alpha 0.01
buffer tail-drop static 16384
```

接口配置需在同一次输入中提交多行，接口上下文仅在本次输入中有效。

```text
display interface
interface 100GE0/0/9
rate 100
undo shutdown
```

### ConnectX 网卡

`mlnx_qos -i eth0` 查询 PFC。追加 `--pfc` 和按优先级 0 到 7 排列的八位逗号分隔位图可覆盖配置，1 表示开启，0 表示关闭。教学网卡统一使用 eth0。另保留简化的 DCQCN、RoCE 和 PFC 教学命令。


```text
dcqcn enable
dcqcn alpha 0.2
dcqcn min-rate 1 max-rate 100
dcqcn recovery-interval 50
roce priority 3
priority 3 pfc enable
```

输入 `help` 查看完整教学子集。

---

## 六、测试与构建

```bash
export PATH="$PWD/.tools/node/bin:$PATH"
npm test        # 运行单元 + 场景验收测试
npm run build   # TypeScript 严格检查 + 生产构建
npm run preview # 预览 dist 构建产物
```

---

## 七、模型边界

- 使用聚合帧和离散事件控制浏览器计算量；动画中的报文是抽样轨迹，不是每个真实报文。
- ECN 按教学队列门限概率标记，CNP 和 DCQCN 保留核心因果与节奏，但不追求 bit 级协议一致。NIC 没有独立 ECN 面板，服务器到 Leaf 的 NIC 出口借用对端 Leaf 的 ECN 门限。
- PFC 按优先级逐跳反压，保留 XOFF/XON 迟滞；由排队端口占用驱动上游暂停，不复刻具体芯片流水线。启用 PFC 的无损优先级网卡在暂停期间由主机侧反压，避免在小型 NIC 硬件队列中尾丢。
- 丢包后的 RTO 会重传整个 NFS 操作，不是真实 NFS/RDMA 选择性重传；重复数据不会重复计入 Goodput。
- ECMP 为确定性逐流哈希，不包含 BGP、EVPN、STP、ARP 或真实 RoCE 连接协商。
- 固定业务模板用于教学，不实现真实文件系统、NFS 文件句柄或 Linux 存储栈。
- 为保证浏览器响应，内核会限制调度事件、指标帧、关键事件和轨迹数量；图表与事件时间轴在此基础上进一步抽样展示。

---

## 八、目录结构

```text
src/sim/          离散事件内核、拓扑校验和测试
src/cli/          CE 风格命令解析与测试
src/workers/      Web Worker 仿真任务
src/hooks/        仿真任务与回放状态
src/components/   固定拓扑、CLI、指标、时间轴
src/data/         默认拓扑与三个场景
src/utils/        配置解析与格式化
src/styles.css    工作台样式
```
