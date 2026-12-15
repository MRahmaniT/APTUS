import { useId } from "react";

// APTUS-Catalog/dist/app.js frameDiagram geometry and annotations.
export default function TypeFrameDiagram({ height, span }: {
  height: { module: number; meters: number };
  span: { module: number; meters: number };
}) {
  const marker = "dim-arrow-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const width = 250 + span.module * 32;
  const x1 = (760 - width) / 2, x2 = x1 + width;
  const bottom = 296, eaves = 190 - (height.module - 3) * 27, peak = eaves - 35;
  const innerX1 = x1 + 6.5, innerX2 = x2 - 6.5, underRoofY = eaves + 6.5;
  const horizontalDimY = bottom - 12, verticalDimX = innerX1 + 24;
  const verticalTextX = verticalDimX + 46, verticalTextY = (bottom + underRoofY) / 2;
  const center = (x1 + x2) / 2, dimColor = "#f58220";
  const markerUrl = "url(#" + marker + ")";
  const format = (n: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(n);
  return <svg className="frame-diagram" role="img"
    aria-label={`نمای شماتیک قاب تیپ ${span.module}M × ${height.module}H، دهانه ${format(span.meters)} متر و ارتفاع ${format(height.meters)} متر`}
    viewBox={`${x1 - 35} ${peak - 35} ${width + 70} ${bottom - peak + 85}`} direction="ltr"
    xmlns="http://www.w3.org/2000/svg">
    <defs><marker id={marker} viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M0 0 L10 5 L0 10 Z" fill={dimColor}/>
    </marker></defs>
    <path d={`M70 ${bottom + 8} H690`} stroke="#e6e6e6" strokeWidth="1.4" strokeDasharray="5 5" fill="none"/>
    <path d={`M${x1} ${bottom} V${eaves} L380 ${peak} L${x2} ${eaves} V${bottom}`}
      fill="none" stroke="#58595b" strokeWidth="13" strokeLinejoin="round"/>
    <path d={`M${x1 - 21} ${bottom + 2} h42 v18 h-42 z M${x2 - 21} ${bottom + 2} h42 v18 h-42 z`} fill="#666666"/>
    <g fill="none" stroke={dimColor}>
      <path d={`M${innerX1} ${bottom - 4} V${horizontalDimY - 8} M${innerX2} ${bottom - 4} V${horizontalDimY - 8}`} strokeWidth="1.15"/>
      <path d={`M${innerX1} ${horizontalDimY} H${innerX2}`} strokeWidth="1.5" markerStart={markerUrl} markerEnd={markerUrl}/>
      <path d={`M${innerX1 + 3} ${underRoofY} H${verticalDimX + 8} M${innerX1 + 3} ${bottom} H${verticalDimX + 8}`} strokeWidth="1.15"/>
      <path d={`M${verticalDimX} ${bottom} V${underRoofY}`} strokeWidth="1.5" markerStart={markerUrl} markerEnd={markerUrl}/>
    </g>
    <rect x={center - 45} y={horizontalDimY - 13.5} width="90" height="27" rx="2" fill="#ffffff"/>
    <rect x={verticalTextX - 34} y={verticalTextY - 13.5} width="68" height="27" rx="2" fill="#ffffff"/>
    <g textAnchor="middle" dominantBaseline="middle" fontFamily="Arial, Helvetica, sans-serif" fontSize="17" fontWeight="500" letterSpacing="0.2" fill="#58595b">
      <text x={center} y={horizontalDimY}>{format(span.meters)} m</text>
      <text x={verticalTextX} y={verticalTextY}>{format(height.meters)} m</text>
    </g>
  </svg>;
}
