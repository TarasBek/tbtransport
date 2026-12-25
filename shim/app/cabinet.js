/* cabinet – cut out of shim/index.js; shared names come in through the imports below */


/* ---------------- personal cabinet (a tab in the bottom menu) ---------------- */
const CAB_CSS = `
.tbx-cab{position:fixed;inset:0;z-index:89;background:#f3f1ec;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;touch-action:pan-y;padding-bottom:calc(76px + env(safe-area-inset-bottom));box-sizing:border-box;font-family:Manrope,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1c1d1f;-webkit-overflow-scrolling:touch}
.tbx-cab .w{max-width:560px;margin:0 auto;padding:18px 12px 24px}
.tbx-cab h1{font-size:22px;font-weight:800;margin:4px 0 14px;letter-spacing:-.01em}
.tbx-cab .card{background:#fff;border:1px solid #e6e2da;border-radius:16px;padding:16px 14px;margin-bottom:12px}
.tbx-cab .me{display:flex;align-items:center;gap:12px}
.tbx-cab .av{width:48px;height:48px;border-radius:50%;background:#1c1d1f;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:20px;flex:none}
.tbx-cab .em{font-weight:800;font-size:15px;overflow-wrap:anywhere}.tbx-cab .sm{color:#6b6e73;font-size:13px;margin-top:2px}
.tbx-cab .row{display:flex;align-items:center;gap:12px;width:100%;min-height:52px;background:none;border:0;border-bottom:1px solid #efebe4;font:inherit;font-weight:700;font-size:15px;color:#1c1d1f;text-align:left;padding:4px 2px;cursor:pointer}
.tbx-cab .row:last-child{border-bottom:0}.tbx-cab .row .i{width:34px;height:34px;border-radius:10px;background:#f3f1ec;display:flex;align-items:center;justify-content:center;font-size:17px;flex:none}
.tbx-cab .row .t{flex:1}.tbx-cab .row .g{color:#b3aea5;font-size:20px}
.tbx-cab .pw{padding:4px 2px 12px;border-bottom:1px solid #efebe4}
.tbx-cab label{display:block;font-size:13px;font-weight:700;color:#6b6e73;margin:10px 0 6px}
.tbx-cab input{width:100%;box-sizing:border-box;height:48px;font:inherit;font-size:16px;padding:0 12px;border:1px solid #e6e2da;border-radius:12px;background:#fff;color:#1c1d1f}
.tbx-cab .btn{display:block;width:100%;height:50px;margin-top:12px;font:inherit;font-weight:800;font-size:15px;border-radius:14px;border:0;cursor:pointer;background:#1c1d1f;color:#fff}
.tbx-cab .msg{min-height:20px;margin-top:8px;font-size:14px;font-weight:700}
.tbx-cab .out{color:#c93c3c}.tbx-cab .out .i{background:#fbe9e9}
*{-webkit-tap-highlight-color:transparent}
summary,button,a,[role=button]{-webkit-user-select:none;user-select:none}
summary:focus:not(:focus-visible),button:focus:not(:focus-visible),a:focus:not(:focus-visible){outline:none}
button:active,summary:active,a.btn:active,a.gsrow:active,.tbnav a:active,[data-cat]:active{opacity:.6}
html.tbx-lock,html.tbx-lock body{overflow:hidden!important;overscroll-behavior:none}
.tbx-cab .pk-top{display:flex;align-items:center;gap:8px;margin:0 0 12px}
.tbx-cab .pk-back{border:0;background:#fff;border:1px solid #e6e2da;border-radius:12px;height:40px;padding:0 12px;font:inherit;font-weight:800;font-size:14px;color:#1c1d1f;cursor:pointer}
.tbx-cab .pk-top h1{margin:0;flex:1}
.tbx-cab .pk-add{border:0;background:#1c1d1f;color:#fff;border-radius:12px;height:40px;padding:0 14px;font:inherit;font-weight:800;font-size:14px;cursor:pointer}
.tbx-cab .pk-chips{display:flex;gap:6px;overflow-x:auto;margin:10px -2px 0;padding:0 2px 2px;scrollbar-width:none}.tbx-cab .pk-chips::-webkit-scrollbar{display:none}
.tbx-cab .pk-chips button{flex:none;font:inherit;font-weight:800;font-size:13px;padding:8px 11px;border-radius:10px;border:2px solid #e6e2da;background:#fff;color:#6b6e73;cursor:pointer}
.tbx-cab .pk-chips button.on{border-color:#1c1d1f;color:#1c1d1f;background:#f3f1ec}
.tbx-cab .pk-it{background:#fff;border:1px solid #e6e2da;border-radius:16px;padding:12px 14px;margin-bottom:10px}
.tbx-cab .pk-h{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}
.tbx-cab .pk-c{font-size:12px;font-weight:800;color:#6b6e73;text-transform:uppercase;letter-spacing:.05em}
.tbx-cab .pk-n{font-size:16px;font-weight:800;margin-top:2px;overflow-wrap:anywhere}
.tbx-cab .pk-m{display:inline-flex;align-items:center;gap:6px;margin-top:8px;background:#eef3fb;color:#1d4f9c;font-weight:800;font-size:14px;padding:7px 10px;border-radius:10px;border:0;font-family:inherit;cursor:pointer;text-align:left;overflow-wrap:anywhere;max-width:100%}
.tbx-cab .pk-d{font-size:13px;color:#6b6e73;margin-top:8px;line-height:1.5;overflow-wrap:anywhere}.tbx-cab .pk-d b{color:#1c1d1f}
.tbx-cab .pk-act{display:flex;gap:6px;flex:none}.tbx-cab .pk-act button{width:36px;height:36px;border-radius:10px;border:0;background:#f3f1ec;font-size:15px;cursor:pointer}
.tbx-cab .pk-act button.del{background:#fbe9e9;color:#c93c3c}
.tbx-cab .pk-g2{display:grid;grid-template-columns:1fr 1fr;gap:8px}.tbx-cab .pk-g2>div{min-width:0}
.tbx-cab select,.tbx-cab textarea{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:11px 12px;border:1px solid #e6e2da;border-radius:12px;background:#fff;color:#1c1d1f}
.tbx-cab select{height:48px}.tbx-cab textarea{min-height:70px;resize:vertical}
.tbx-cab .pk-sh{display:flex;align-items:center;gap:10px;width:100%;margin-top:10px;padding:10px 12px;border-radius:12px;border:1px dashed #bcd0f0;background:#eef3fb;color:#1d4f9c;font:inherit;font-weight:800;font-size:14px;text-align:left;cursor:pointer}
.tbx-cab .pk-sh small{display:block;font-weight:600;font-size:12px;color:#4a6a9c;margin-top:2px;overflow-wrap:anywhere}
.tbx-cab .pk-sh.on{border-style:solid;background:#e6effc}
.tbx-cab .pk-by{font-size:12px;color:#8a8d92;margin-top:6px}
.tbx-cab .pk-empty{color:#6b6e73;font-size:15px;text-align:center;padding:24px 8px}
.tbx-cab .ver{text-align:center;color:#a19c93;font-size:12px;margin-top:6px}
.tbx-cab .me .chip{flex:none;font-size:12px;font-weight:800;padding:6px 9px;border-radius:999px;background:#f3f1ec;color:#6b6e73;white-space:nowrap}
.tbx-cab .chip.free{background:#e6f4ec;color:#178a4c}.tbx-cab .chip.busy{background:#fbe9e9;color:#c93c3c}
.tbx-cab .tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:12px}.tbx-cab .tiles.four{grid-template-columns:1fr 1fr}
.tbx-cab .tile{display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-height:96px;padding:14px 12px;background:#fff;border:1px solid #e6e2da;border-radius:16px;font:inherit;color:#1c1d1f;text-align:left;cursor:pointer}
.tbx-cab .tile .ti{font-size:24px;line-height:1;margin-bottom:auto}.tbx-cab .tile b{font-size:15px;font-weight:800;margin-top:10px}.tbx-cab .tile small{font-size:12px;color:#6b6e73;font-weight:600}
.tbx-cab .tile small.new{color:#e0412f;font-weight:800}
.tbx-cab .seg{display:inline-flex;background:#f3f1ec;border-radius:10px;padding:3px;gap:2px}.tbx-cab .seg button{border:0;background:none;font:inherit;font-weight:800;font-size:13px;line-height:1;padding:0 6px;min-width:44px;height:34px;border-radius:8px;color:#6b6e73;cursor:pointer}
.tbx-cab .seg button.on{background:#fff;color:#1c1d1f;box-shadow:0 1px 3px rgba(0,0,0,.08)}
.tbx-cab .idea{background:#eef3fb;border:1px solid #d8e3f5;border-radius:16px;padding:6px 14px;margin-bottom:12px}.tbx-cab .idea .row .i{background:#fff}
.tbx-cab .row .t small{display:block;font-size:13px;font-weight:600;color:#6b6e73;margin-top:2px}
.tbx-cab .idea .row .t small{display:block;font-size:12px;font-weight:600;color:#4a6a9c;margin-top:2px}.tbx-cab .idea textarea{margin-top:4px}
.tbx-cab .foot{text-align:center;color:#a19c93;font-size:12px;margin-top:10px;line-height:2}.tbx-cab .foot button{border:0;background:none;font:inherit;color:#6b6e73;text-decoration:underline;cursor:pointer;padding:0}.tbx-cab .foot button.o{color:#c93c3c}`;

export { CAB_CSS };
