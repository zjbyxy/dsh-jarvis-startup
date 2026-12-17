export const name = 'jarvis-startup';
export function apply(ctx) {
  // Frontend is auto-discovered through dsh.client. No process launch or chat access.
  // Early curtain avoids the workspace flashing while the offline bundle loads.
  ctx.inject(['webServer'], owner => {
    const server = owner.get('webServer');
    if (!server?.tapIndex) return;
    owner.effect(() => server.tapIndex(html => {
      if (html.includes('data-jarvis-boot')) return html;
      const boot = `<script data-jarvis-boot>(()=>{try{if(localStorage.getItem('jarvis-harness-enabled')==='false')return;const s=document.createElement('style');s.id='jarvis-early';s.textContent='html::after{content:"";position:fixed;inset:0;background:#010508;z-index:2147483646;pointer-events:none}';document.head.appendChild(s);setTimeout(()=>s.remove(),20000);}catch{}})()</script>`;
      return html.replace('</head>',boot+'</head>');
    }));
  });
}
