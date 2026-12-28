import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ArrowUp, SquareTerminal, Trash2 } from 'lucide-react';
import { executeCommand } from '../cli/parser';
import { practiceCommands, type LabDefinition } from '../data/labs';
import type { NetworkConfig, SimulationResult } from '../sim/types';

interface Props {
  lab: LabDefinition;
  config: NetworkConfig;
  target: string;
  select: (id: string) => void;
  result: SimulationResult | null;
  onChange: (config: NetworkConfig) => void;
}

export function CliPanel({ lab, config, target, select, result, onChange }: Props) {
  const [input, setInput] = useState('');
  const [history, log] = useState<string[]>([]);
  const output = useRef<HTMLDivElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const nodes = config.nodes.filter(n => n.id === target || n.device === target);
  const node = nodes[0];
  const pfc = node.device === 'switch' ? node.switch.pfc : node.nic.pfc;
  const state = [
    'PFC    ' + (pfc.enabled ? '优先级 ' + pfc.priorities.join(', ') : '关闭'),
    ...(node.device === 'switch' ? [
      'ECN    ' + (node.switch.ecn.enabled ? node.switch.ecn.minKb + '–' + node.switch.ecn.maxKb + ' KiB' : '关闭'),
      '尾丢   ' + (node.switch.tailDropMode === 'static' ? 'static ' + node.switch.staticWatermarkKb + ' KiB' : 'dynamic α = ' + node.switch.dynamicAlpha),
    ] : [
      'RoCE   优先级 ' + node.nic.rocePriority,
      'DCQCN  ' + (node.nic.dcqcn.enabled ? '开启' : '关闭'),
    ]),
  ];
  const ce = node.device === 'switch';
  const label = nodes.length > 1 ? (ce ? '全部 CE' : '全部 CX') : nodes[0].name;
  const prompt = ce ? `<${label}>` : `${label} $`;
  useEffect(() => { output.current?.scrollTo(0, output.current.scrollHeight); }, [history]);
  function execute() {
    if (!input.trim()) return;
    let next = config;
    const responses = nodes.map(node => {
      const response = executeCommand(next, node.id, input, result ?? undefined);
      next = response.config;
      return response.output;
    });
    const message = new Set(responses).size === 1
      ? (nodes.length > 1 ? `[${nodes.length} 台] ` : '') + responses[0]
      : responses.map((text, i) => nodes[i].name + ' · ' + text).join('\n');
    log(prev => [...prev, prompt + ' ' + input, message].slice(-100));
    if (JSON.stringify(next) !== JSON.stringify(config)) onChange(next);
    setInput('');
    editor.current?.focus();
  }
  function fill(command: string) {
    setInput(command);
    editor.current?.focus();
  }
  return <section className="cli">
    <div className="heading"><h2><SquareTerminal/>设备终端</h2>
      <select aria-label="CLI 目标设备" value={target} onChange={e => select(e.target.value)}>
        {['switch', 'server'].map(device => <optgroup key={device} label={device === 'switch' ? '华为 CE 交换机' : 'ConnectX 网卡'}>
          <option value={device}>{device === 'switch' ? '全部 CE × 4' : '全部 CX × 8'}</option>
          {config.nodes.filter(n => n.device === device).map(n => <option key={n.id} value={n.id}>{device === 'switch' ? 'CE' : 'CX'} · {n.name}</option>)}
        </optgroup>)}
      </select>
      <button title="清屏" onClick={() => log([])}><Trash2 size={16}/></button>
    </div>
    <div className="console" ref={output} role="log">
      {history.map((line,i) => <pre key={i} className={i % 2 === 0 ? 'command' : line.includes('错误') ? 'bad' : ''}>{line}</pre>)}
      <div className="connected">已连接 · {ce ? 'Huawei CE 交换机' : 'ConnectX 网卡'} · {label}</div>
      {!history.length && nodes.length === 1 && <pre className="state">{state.join('\n')}</pre>}
      {!history.length && <p className="hint">输入 <kbd>help</kbd> 查看命令，按 Shift + Enter 换行。</p>}
    </div>
    <div className="practice">
      <div>参考命令 <small>点击填入，回车执行</small></div>
      <div className="shortcuts">
        <button onClick={() => fill(ce ? 'display dcb' : 'mlnx_qos -i eth0')}>查看配置</button>
        {practiceCommands(lab).map(({ device, command }) =>
          <button key={device} title={command} onClick={() => { select(device); fill(command); }}>
            {device === 'switch' ? '全部 CE' : '全部 CX'}<ArrowUpRight size={14}/>
          </button>)}
      </div>
    </div>
    <div className="entry"><code>{prompt}</code>
      <textarea ref={editor} rows={2} aria-label="CLI 命令" spellCheck={false} placeholder="输入命令…" value={input}
        onChange={e => setInput(e.target.value)} onKeyDown={e => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); execute(); }
        }}/>
      <button title="执行命令" disabled={!input.trim()} onClick={execute}><ArrowUp size={19}/></button>
    </div>
  </section>;
}
