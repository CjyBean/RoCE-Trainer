import { Network } from 'lucide-react';
import type { NetworkConfig, NetworkNode, PacketTrace } from '../sim/types';

interface Props {
  config: NetworkConfig;
  selected: string;
  select: (id: string) => void;
  traces?: PacketTrace[];
  time: number;
}

const legend = { '数据': '#009879', ECN: '#d9860b', CNP: '#8960d1', PFC: '#e35454' };

function Chassis({ node, active }: { node: NetworkNode; active: boolean }) {
  const ink = active ? '#fff' : '#262626';
  return <>
    <g fill="none" stroke={ink} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
      {node.device === 'switch' ? <>
        <rect x="-31" y="-22" width="62" height="28" rx="7"/>
        <path d="M-23 -12h4m6 0h4m6 0h4m6 0h4M-23 -5h4m6 0h4m6 0h4m6 0h4"/>
        <circle cx="21" cy="-8" r="2" fill={ink}/>
      </> : node.kind === 'storage' ? <>
        <ellipse cy="-21" rx="21" ry="7"/>
        <path d="M-21 -21V3a21 7 0 0 0 42 0v-24M-21 -9a21 7 0 0 0 42 0"/>
      </> : <>
        <rect x="-23" y="-26" width="46" height="15" rx="4"/>
        <rect x="-23" y="-6" width="46" height="15" rx="4"/>
        <path d="M-15 -18.5h3M-15 1.5h3M4 -18.5h10M4 1.5h10"/>
      </>}
    </g>
    <text y="35" textAnchor="middle" fill={ink}>{node.name.length > 10 ? node.name.slice(0,9) + '…' : node.name}</text>
  </>;
}

export function TopologyCanvas({ config, selected, select, traces = [], time }: Props) {
  const nodes = new Map(config.nodes.map(node => [node.id, node]));
  const active = (node: NetworkNode) => node.id === selected || node.device === selected;
  const packets = traces.filter(t => t.timeUs <= time && t.timeUs + Math.max(80, t.endUs - t.timeUs) > time).slice(-55);
  return <>
    <div className="heading"><h2><Network/>网络拓扑</h2>
      <div className="legend">{Object.entries(legend).map(([name,color]) => <span key={name}><i style={{background:color}}/>{name}</span>)}</div>
    </div>
    <div className="diagram"><svg viewBox="0 0 1000 515" aria-label="点击设备连接 CLI">
      {config.links.map(link => {
        const a = nodes.get(link.source)!;
        const b = nodes.get(link.target)!;
        const color = !link.enabled ? '#f07578' : active(a) || active(b) ? '#198972' : '#b5b9b8';
        return <g key={link.id}>
          <title>{link.name} · {link.enabled ? link.rateGbps + ' Gbps' : '已关闭'}</title>
          <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={color} strokeWidth="2" strokeDasharray={link.enabled ? '' : '6 6'}/>
          <circle cx={(a.x+b.x)/2} cy={(a.y+b.y)/2} r="4" stroke={color} fill="#fff" strokeWidth="2"/>
        </g>;
      })}
      {packets.map(t => {
        const a = nodes.get(t.fromNodeId)!;
        const b = nodes.get(t.toNodeId)!;
        const ratio = (time-t.timeUs)/Math.max(80,t.endUs-t.timeUs);
        const color = t.kind === 'pfc' ? legend.PFC : t.kind === 'cnp' ? legend.CNP : t.marked ? legend.ECN : legend.数据;
        return <circle key={t.id} cx={a.x+(b.x-a.x)*ratio} cy={a.y+(b.y-a.y)*ratio} r="5" fill={color}/>;
      })}
      {config.nodes.map(node =>
        <g key={node.id} transform={`translate(${node.x},${node.y})`} role="button" aria-label={node.name}
          aria-pressed={active(node)} tabIndex={0} onClick={() => select(node.id)}
          onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(node.id); } }}>
          <title>{node.name} · {node.device === 'switch' ? 'Huawei CE' : 'ConnectX'} · 点击连接</title>
          <rect className="selection" x="-62" y="-45" width="124" height="96" rx="18"/>
          <Chassis node={node} active={active(node)}/>
        </g>)}
    </svg></div>
  </>;
}
