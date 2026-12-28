import { useMemo, useState } from 'react';
import { Activity, AlertTriangle, Gauge, Layers3, RadioTower, Timer } from 'lucide-react';
import type { MetricFrame, SimulationResult, SimulationSummary } from '../sim/types';
import { EVENT_NAMES, formatGbps, formatNumber, formatTime } from '../utils/format';
import { MetricChart, type ChartSeries } from './MetricChart';

interface MetricsPanelProps {
  result: SimulationResult | null;
  currentFrame: MetricFrame | null;
  timeUs: number;
  baseline?: SimulationSummary;
  status: string;
  onSeek: (timeUs: number) => void;

}

type ChartMode = 'throughput' | 'queue' | 'latency';
const colors = ['#2563eb', '#0d9488', '#7c3aed', '#d97706', '#e11d48', '#0891b2', '#65a30d', '#ea580c'];

export function MetricsPanel({ result, currentFrame, timeUs, baseline, status, onSeek }: MetricsPanelProps) {
  const [expanded, expand] = useState(false);
  const [mode, setMode] = useState<ChartMode>('throughput');
  const [eventFilter, setEventFilter] = useState('all');
  const frames = result?.frames ?? [];


  const chart = useMemo((): { series: ChartSeries[]; unit: string } => {
    if (mode === 'queue') {
      return { unit: 'KB', series: [{ id: 'queue', label: '全网最大队列', color: '#ac6500', values: frames.map((f) => f.total.maxQueueKb) }] };
    }
    if (mode === 'latency') {
      const flowIds = Object.keys(frames[0]?.flows ?? {}).slice(0, 8);
      return {
        unit: 'ms',
        series: flowIds.map((id, index) => ({ id, label: id, color: colors[index], values: frames.map((f) => (f.flows[id]?.rttUs ?? 0) / 1000) })),
      };
    }
    return {
      unit: 'Gbps',
      series: [
        { id: 'offered', label: '端侧发送速率', color: '#4770be', values: frames.map((f) => f.total.offeredGbps) },
        { id: 'goodput', label: '有效 Goodput', color: '#008563', values: frames.map((f) => f.total.goodputGbps) },
      ],
    };
  }, [mode, frames]);

  const filteredEvents = useMemo(() => result?.events.filter(event =>
    eventFilter === 'all' || event.type === eventFilter || (eventFilter === 'pfc-on' && event.type === 'pfc-off')
  ).slice(0, 100) ?? [], [result, eventFilter]);

  const cards = [
    { label: '丢包 / 重传', icon: AlertTriangle, read: (s: SimulationSummary) => `${formatNumber(s.drops)} / ${formatNumber(s.retransmissions)}` },
    { label: 'PFC 暂停', icon: RadioTower, read: (s: SimulationSummary) => formatNumber(s.pfcPauses) },
    { label: 'ECN / CNP', icon: Activity, read: (s: SimulationSummary) => `${formatNumber(s.ecnMarks)} / ${formatNumber(s.cnpCount)}` },
    { label: 'P95 操作时延', icon: Timer, read: (s: SimulationSummary) => formatNumber(s.p95RttUs / 1000, 2) + ' ms' },
    { label: '队列高水位', icon: Layers3, read: (s: SimulationSummary) => formatNumber(s.peakQueueKb) + ' KiB' },
    { label: '平均 Goodput', icon: Gauge, read: (s: SimulationSummary) => formatGbps(s.goodputGbps) },
  ];
  return (
    <section className="metrics-panel">
      <div className="heading">
        <h2><Activity/>实验结果</h2><small>{status}</small>
        {result && <small className="right">完成流数 {result.summary.completedFlows} / {result.summary.totalFlows}</small>}
      </div>
      <div className="cards">
        {cards.map(({ label, icon: Icon, read }, i) =>
          <div key={label}><span><Icon size={15}/>{label}</span>
            <strong className={i === 0 && result?.summary.drops ? 'bad' : ''}>{result ? read(result.summary) : '—'}</strong>
            {baseline && <small>初始 {read(baseline)}</small>}
          </div>)}
      </div>
      <details onToggle={e => expand(e.currentTarget.open)}>
        <summary>性能曲线与关键事件</summary>
        {expanded && <>
        <div className="modes">
          {(['throughput','queue','latency'] as const).map((value,i) =>
            <button key={value} aria-pressed={mode === value} onClick={() => setMode(value)}>{['吞吐','队列','时延'][i]}</button>)}
          <small>当前 Goodput {formatGbps(currentFrame?.total.goodputGbps ?? 0)}</small>
        </div>
      <div className="metrics-body">
        <div className="chart-area">
          {result ? <MetricChart frames={frames} series={chart.series} timeUs={timeUs} unit={chart.unit} onSeek={onSeek} /> : <div className="chart-empty">运行实验后显示吞吐、队列与时延曲线</div>}
        </div>
        <div className="event-console">
          <div className="event-console-header">
            <span>关键事件 · 前 100 条</span>
            <select aria-label="事件类型" value={eventFilter} onChange={(event) => setEventFilter(event.target.value)}>
              <option value="all">全部</option><option value="ecn">ECN</option><option value="cnp">CNP</option>
              <option value="pfc-on">PFC</option><option value="retransmit">重传</option><option value="drop">丢包</option>
            </select>
          </div>
          <div className="event-list">
            {filteredEvents.length ? filteredEvents.map((event) => (
              <button key={event.id} className={`event-row event-${event.type}`} onClick={() => onSeek(event.timeUs)}>
                <span className="event-time">{formatTime(event.timeUs)}</span>
                <i />
                <span><strong>{EVENT_NAMES[event.type] ?? event.type}</strong><small>{event.message}</small></span>
              </button>
            )) : <div className="events-empty">暂无匹配事件</div>}
          </div>
        </div>
      </div>
        </>}
      </details>
    </section>
  );
}
