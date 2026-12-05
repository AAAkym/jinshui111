import { POINT_REPORT_SCOPE, type PointDiagnosis } from './pointAdvisor';

const HTML_ENTITIES: Record<string, string> = {
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => HTML_ENTITIES[character]);
}

export function pointDiagnosisHtml(report: PointDiagnosis, modelNote?: string) {
  const sections = report.dimensions.map(({ label, detail }) =>
    `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(detail)}</dd></div>`).join('');
  const actions = report.actions.map((action) => `<li>${escapeHtml(action)}</li>`).join('');
  const metrics = report.metrics.map(({ label, before, after }) =>
    `<tr><th scope="row">${escapeHtml(label)}</th><td>${escapeHtml(before)}</td><td>${escapeHtml(after)}</td></tr>`).join('');
  const title = escapeHtml(`${report.store.code} ${report.store.name} · AI 点位诊断`);
  const note = modelNote ? `<h2>外部模型补充建议</h2><p class="note">${escapeHtml(modelNote)}</p>` : '';

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
  body{color:#192735;background:#f0f4f6;margin:0;font:16px/1.65 system-ui,"Microsoft YaHei",sans-serif}
  main{box-sizing:border-box;max-width:860px;margin:32px auto;padding:40px;background:#fff;border-top:6px solid #007c78}
  header{border-bottom:1px solid #c8d7dc;padding-bottom:18px;margin-bottom:24px}
  h1{font-size:clamp(23px,4vw,32px);line-height:1.3;margin:0 0 10px;color:#102c37}
  h2{font-size:20px;margin:24px 0 8px;color:#006561;break-after:avoid}
  p,dl{margin:0 0 12px} .meta,.scope{color:#415661} .note{white-space:pre-wrap;overflow-wrap:anywhere}
  dl div,li{margin-bottom:8px;break-inside:avoid} dt{font-weight:700} dd{margin:0}
  table{width:100%;border-collapse:collapse} th,td{padding:8px;text-align:left;border-bottom:1px solid #d3dfe4}
  thead{background:#e4f2f0} .scope{margin-top:24px;border-top:1px solid #c8d7dc;padding-top:12px;font-size:14px}
  @media (max-width:560px){main{margin:0;padding:24px 16px}}
  @media print{body{background:#fff;font-size:11pt}main{margin:0;padding:0;max-width:none} tr{break-inside:avoid}}
</style>
</head>
<body><main>
<header><h1>${title}</h1><p class="meta">${escapeHtml(report.zone)} · ${escapeHtml(report.store.category)} · 离线诊断引擎</p><p>${escapeHtml(report.summary)}</p></header>
<h2>痛点假设</h2><p>${escapeHtml(report.pain)}</p>
<h2>分析依据</h2><dl>${sections}</dl>
<h2>优先行动</h2><ol>${actions}</ol>
<h2>方案推演</h2><p>${escapeHtml(report.scenario)}。${escapeHtml(report.scenarioNote)}</p>
<table><thead><tr><th scope="col">指标</th><th scope="col">基准</th><th scope="col">建议方案</th></tr></thead><tbody>${metrics}</tbody></table>
<h2>现场验证</h2><p>${escapeHtml(report.validation)}</p>
${note}
<p class="scope">${escapeHtml(POINT_REPORT_SCOPE)}</p>
</main></body></html>`;
}

export function downloadPointDiagnosis(report: PointDiagnosis, modelNote?: string) {
  const blob = new Blob([pointDiagnosisHtml(report, modelNote)], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${report.store.code}-${report.store.shortName}-${report.hour}时-AI点位诊断.html`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
