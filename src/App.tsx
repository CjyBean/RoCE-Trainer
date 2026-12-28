import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Play, RotateCcw, X } from 'lucide-react';
import { LABS, type LabDefinition } from './data/labs';
import { useSimulation } from './hooks/useSimulation';
import { usePlayback } from './hooks/usePlayback';
import { validateConfig } from './sim/topology';
import type { NetworkConfig, SimulationSummary } from './sim/types';
import { CliPanel } from './components/CliPanel';
import { TopologyCanvas } from './components/TopologyCanvas';
import { Timeline } from './components/Timeline';
import { MetricsPanel } from './components/MetricsPanel';
import './styles.css';

export default function App() {
  const [lab, select] = useState(LABS[0]);
  const [reset, restart] = useState(0);
  const [guide, show] = useState(false);
  return <>
    <header><div className="bar">
      <strong className="brand"><img src="/favicon.svg" alt="" width="30" />RoCE Trainer</strong>
      <nav aria-label="实验场景">{LABS.map(item =>
        <button key={item.id} aria-current={item === lab ? 'page' : undefined} onClick={() => select(item)}>
          <b>{item.index}</b>{item.shortTitle}
        </button>)}</nav>
      <button onClick={() => show(true)}><BookOpen size={17}/>实验指南</button>
    </div></header>
    <Experiment key={lab.id + reset} lab={lab} reset={() => restart(reset + 1)} />
    {guide && <dialog ref={el => { if (el && !el.open) el.showModal(); }} onClose={() => show(false)}>
      <div className="heading"><h2>{lab.title}</h2><button aria-label="关闭" onClick={() => show(false)}><X/></button></div>
      <ol>{lab.steps.map(step => <li key={step}>{step}</li>)}</ol>
      <p>点击拓扑可连接单台设备。点击「参考命令」中的设备组会选中该组并填入命令，按 Enter 执行，Shift + Enter 换行。输入 help 查看教学命令。</p>
      <p>切换实验或重置会清空当前练习。回放中的报文经过抽样，结果统计覆盖全程。</p>
      {lab.observations.map(note => <p key={note}>{note}</p>)}
      <small>教学仿真仅用于理解趋势，命令和数值不代表真实硬件。</small>
    </dialog>}
  </>;
}

function Experiment({ lab, reset }: { lab: LabDefinition; reset: () => void }) {
  const [initial] = useState(lab.create);
  const [config, update] = useState(initial);
  const [target, select] = useState('leaf-02');
  const [submitted, submit] = useState(initial);
  const [baseline, save] = useState<SimulationSummary>();
  const { result, running, progress, error, run } = useSimulation();
  const playback = usePlayback(result);
  useEffect(() => { run(initial); }, [initial, run]);
  useEffect(() => { if (result && submitted === initial) save(result.summary); }, [result, submitted, initial]);
  const dirty = submitted !== config;
  const issue = useMemo(() => validateConfig(config).find(i => i.severity === 'error'), [config]);
  const duration = result?.summary.durationUs ?? config.settings.durationUs;
  function seek(time: number) {
    playback.setPlaying(false);
    playback.seek(time);
  }
  function change(next: NetworkConfig) {
    playback.setPlaying(false);
    update(next);
  }
  return <main>
    <div className="intro">
      <div><h1>{lab.title}</h1><p>{lab.subtitle}</p></div>
      <div className="actions">
        <button onClick={reset} title="清空本次练习并重新运行故障配置"><RotateCcw size={16}/>重置实验</button>
        <button className="primary" disabled={running || !!issue} onClick={() => { submit(config); run(config); }}>
          <Play size={16} fill="currentColor"/>{running ? `计算中 ${Math.round(progress * 100)}%` : dirty ? '运行新配置' : '运行实验'}
        </button>
      </div>
    </div>
    {(issue || error) && <p role="alert">{issue?.message ?? error}</p>}
    <div className="workspace">
      <section className="network">
        <TopologyCanvas config={config} selected={target} select={select} traces={result?.traces} time={playback.timeUs}/>
        <Timeline timeUs={playback.timeUs} durationUs={duration} events={result?.events ?? []}
          playing={playback.playing} speed={playback.speed} disabled={!result || running}
          onPlay={() => playback.timeUs >= duration ? playback.restart() : playback.setPlaying(v => !v)}
          onSpeed={playback.setSpeed} onSeek={seek} onStep={playback.step} onRestart={playback.restart}/>
      </section>
      <CliPanel lab={lab} config={config} target={target} select={select} result={dirty || running ? null : result} onChange={change}/>
    </div>
    <MetricsPanel result={result} baseline={submitted !== initial && !running && !error ? baseline : undefined}
      status={dirty || error ? '配置已更改 · 显示上次结果' : running ? '计算中' : submitted === initial ? '初始配置' : 'CLI 配置'}
      timeUs={playback.timeUs} currentFrame={playback.currentFrame} onSeek={seek}/>
  </main>;
}
