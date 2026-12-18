const fs = require('fs');
const path = require('path');

const target = path.resolve(process.argv[2] || 'archive/internal-budget-execution-create-20260820-mobile-try.html');
const source = fs.readFileSync(target, 'utf8');
const match = source.match(/const pages=(\{.*?\});\s*const frame=/s);

if (!match) {
  throw new Error('pages 数据不存在，停止生成。');
}

const pages = JSON.parse(match[1]);
for (const page of ['home', 'create', 'detail']) {
  if (!pages[page]) throw new Error(`缺少 ${page} 页面。`);
  const html = Buffer.from(pages[page], 'base64').toString('utf8');
  if (!html.includes('<html')) throw new Error(`${page} 页面解码失败。`);
}

const output = `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <title>内部予算執行モバイルプロトタイプ</title>
  <style>
    *{box-sizing:border-box}
    html,body{width:100%;height:100%;margin:0;overflow:hidden;background:#e9e9ed}
    iframe{display:block;width:100%;height:100%;border:0;background:#fff}
    iframe[hidden]{display:none}
  </style>
</head>
<body>
  <iframe id="prototype" title="内部予算執行モバイルプロトタイプ"></iframe>
  <script>
    const pages=${JSON.stringify(pages)};
    const frame=document.getElementById('prototype');
    let loggedIn=pageFromHash()!=='home',lastHomeView='home',approvalHistoryFrame;
    function validPage(value){return value==='ai'||Object.prototype.hasOwnProperty.call(pages,value)?value:'home'}
    function pageFromHash(){return validPage(location.hash.slice(1))}
    function closeApprovalHistory(){
      if(!approvalHistoryFrame)return;
      approvalHistoryFrame.remove();
      approvalHistoryFrame=null;
      frame.hidden=false;
    }
    function showApprovalHistory(context){
      if(approvalHistoryFrame)return;
      const historyFrame=document.createElement('iframe');
      approvalHistoryFrame=historyFrame;
      historyFrame.title='電子承認履歴';
      historyFrame.hidden=true;
      historyFrame.onload=()=>historyFrame.contentWindow.postMessage({type:'open-approval-history',context},'*');
      historyFrame.src='data:text/html;charset=utf-8;base64,'+pages.home;
      document.body.append(historyFrame);
    }
    function showPage(page,{copyDraft,editDraft}={}){
      closeApprovalHistory();
      const target=validPage(page);
      frame.onload=()=>{
        if(target==='home')frame.contentWindow.postMessage({type:'restore-home-state',loggedIn,view:lastHomeView},'*');
        if(target==='create'&&editDraft)frame.contentWindow.postMessage({type:'edit-draft',draft:editDraft},'*');
        else if(target==='create'&&copyDraft)frame.contentWindow.postMessage({type:'copy-draft',draft:copyDraft},'*');
      };
      frame.dataset.mode=target;
      if(target==='ai'||target==='create'){
        const bytes=Uint8Array.from(atob(pages.create),character=>character.charCodeAt(0));
        frame.srcdoc=new TextDecoder().decode(bytes);
      }else{
        frame.src='data:text/html;charset=utf-8;base64,'+pages[target];
        frame.removeAttribute('srcdoc');
      }
      if(location.hash!=='#'+target)history.replaceState(null,'','#'+target);
    }
    addEventListener('message',event=>{
      if(!event.data)return;
      if(event.source===approvalHistoryFrame?.contentWindow){
        if(event.data.type==='approval-history-ready'){
          frame.hidden=true;
          approvalHistoryFrame.hidden=false;
          approvalHistoryFrame.contentWindow.postMessage({type:'focus-approval-history'},'*');
        }
        if(event.data.type==='close-approval-history'){
          closeApprovalHistory();
          frame.contentWindow.postMessage({type:'approval-history-return'},'*');
        }
        return;
      }
      if(event.source!==frame.contentWindow)return;
      if(event.data.type==='show-approval-history'&&frame.dataset.mode==='detail')showApprovalHistory(event.data.context);
      if(event.data.type==='auth-change')loggedIn=Boolean(event.data.loggedIn);
      if(event.data.type==='home-view-change')lastHomeView=event.data.view||'home';
      if(event.data.type==='navigate')showPage(event.data.page,event.data);
      if(event.data.type==='ai-entry-complete'&&pageFromHash()==='ai')history.replaceState(null,'','#create');
    });
    addEventListener('hashchange',()=>showPage(pageFromHash()));
    showPage(pageFromHash());
  <\/script>
</body>
</html>
`;

fs.writeFileSync(target, output, 'utf8');
console.log(`已生成: ${target}`);
