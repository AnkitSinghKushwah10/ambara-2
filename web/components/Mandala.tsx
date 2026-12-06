export default function Mandala({ className = 'mandala' }: { className?: string }) {
  const shapes = [];
  for (let i = 0; i < 24; i++) {
    const a = i * 15;
    shapes.push(<ellipse key={'e' + i} rx="22" ry="80" transform={`rotate(${a})`} />, <circle key={'c' + i} r="4" cy="-88" transform={`rotate(${a + 7.5})`} />);
  }
  return (
    <svg className={className} viewBox="-100 -100 200 200" aria-hidden="true">
      <g fill="none" stroke="#c8a96a" strokeWidth=".6">{shapes}<circle r="30" /><circle r="60" /><circle r="96" /></g>
    </svg>
  );
}
