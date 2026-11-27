const $=s=>document.querySelector(s);
const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY='biblioteca-2026';
let S,user=null,tab='acervo',F={q:'',g:'',d:false};

function seed(){
 const b=(id,t,a,g,y,c,d=true)=>({id,isbn:'978-85-'+(1000+id*7),titulo:t,autor:a,genero:g,ano:y,classif:c,disp:d});
 return{offset:0,nid:100,cfg:{prazo:7,multa:1.5},
  books:[b(1,'Dom Casmurro','Machado de Assis','Romance',1899,12),b(2,'O Pequeno Príncipe','Antoine de Saint-Exupéry','Infantil',1943,0),
  b(3,'Capitães da Areia','Jorge Amado','Romance',1937,14),b(4,'O Cortiço','Aluísio Azevedo','Romance',1890,14),
  b(5,'1984','George Orwell','Ficção',1949,16,false),b(6,'Drácula','Bram Stoker','Terror',1897,16),
  b(7,'A Hora da Estrela','Clarice Lispector','Romance',1977,14),b(8,'Turma da Mônica: Histórias','Mauricio de Sousa','Infantil',2010,0)],
  loans:[],res:[],notes:[]};
}
function load(){try{const r=localStorage.getItem(KEY);return r?JSON.parse(r):null}catch(e){return null}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
S=load()||seed();

/* datas */
const pad=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()+S.offset);return iso(d)};
const addDays=(s,n)=>{const d=new Date(s+'T00:00');d.setDate(d.getDate()+n);return iso(d)};
const days=(a,b)=>Math.round((new Date(b+'T00:00')-new Date(a+'T00:00'))/864e5);
const fmt=s=>s.split('-').reverse().join('/');
const money=v=>'R$ '+v.toFixed(2).replace('.',',');
const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('show'),3200)};
const isStaff=()=>user&&user.perfil!=='leitor';
const book=id=>S.books.find(b=>b.id===id);

/* funcionalidade 1: idade x classificação indicativa (regra 3) */
function idade(){if(!user.nasc)return 99;const n=new Date(user.nasc+'T00:00'),h=new Date(today()+'T00:00');let a=h.getFullYear()-n.getFullYear();if(h<new Date(h.getFullYear(),n.getMonth(),n.getDate()))a--;return a}
const podeLer=b=>isStaff()||idade()>=b.classif;
const classifTxt=c=>c?c+'+':'Livre';

/* multas e atrasos (regra 2) */
const multa=l=>l.devolucao?l.multa:Math.max(0,days(l.prevista,today()))*S.cfg.multa;
const atrasado=l=>!l.devolucao&&days(l.prevista,today())>0;
const meus=()=>S.loans.filter(l=>l.leitor===user.nome);
const bloqueado=()=>meus().some(l=>atrasado(l)||(l.devolucao&&l.multa>0&&!l.pago));

/* funcionalidade 2: empréstimo com bloqueio */
function emprestar(id){
 const b=book(id);
 if(bloqueado())return toast('Empréstimos bloqueados: há atraso ou multa pendente. Regularize com um funcionário.');
 if(!podeLer(b))return toast('Classificação '+classifTxt(b.classif)+': acima da sua idade.');
 if(!b.disp)return toast('Livro indisponível. Faça uma reserva.');
 b.disp=false;
 const l={id:S.nid++,livro:id,leitor:user.nome,retirada:today(),prevista:addDays(today(),S.cfg.prazo),devolucao:null,multa:0,pago:true};
 S.loans.push(l);
 notificar(user.nome,'Empréstimo registrado: “'+b.titulo+'”. Devolva até '+fmt(l.prevista)+'.');
 toast('Empréstimo realizado! Devolução até '+fmt(l.prevista));save();render();
}
/* funcionalidade 3: devolução com cálculo de multa */
function devolver(id){
 const l=S.loans.find(x=>x.id===id);l.multa=multa(l);l.devolucao=today();l.pago=l.multa===0;
 const b=book(l.livro);b.disp=true;
 if(l.multa>0)notificar(l.leitor,'Devolução de “'+b.titulo+'” com multa de '+money(l.multa)+'.');
 const r=S.res.find(x=>x.livro===l.livro&&x.status==='Ativa');
 if(r){r.status='Disponível';notificar(r.leitor,'Sua reserva de “'+b.titulo+'” está disponível para retirada!')}
 toast(l.multa>0?'Devolvido. Multa: '+money(l.multa):'Devolução registrada.');save();render();
}
function pagar(id){const l=S.loans.find(x=>x.id===id);l.pago=true;toast('Pagamento registrado.');save();render()}
/* funcionalidade 4: reservas e notificações (regra 4) */
function reservar(id){
 const b=book(id);
 if(b.disp)return toast('O livro está disponível. Faça o empréstimo.');
 if(S.res.some(r=>r.livro===id&&r.leitor===user.nome&&r.status!=='Cancelada'&&r.status!=='Retirada'))return toast('Você já reservou este livro.');
 if(!podeLer(b))return toast('Classificação '+classifTxt(b.classif)+': acima da sua idade.');
 S.res.push({id:S.nid++,livro:id,leitor:user.nome,data:today(),status:'Ativa'});
 toast('Reserva feita!');save();render();
}
function notificar(leitor,msg,key){
 if(key&&S.notes.some(n=>n.key===key))return;
 S.notes.unshift({id:S.nid++,leitor,msg,data:today(),lida:false,key});
}
function verificarPrazos(){
 S.loans.filter(l=>!l.devolucao).forEach(l=>{
  const d=days(today(),l.prevista),t=book(l.livro).titulo;
  if(d>=0&&d<=2)notificar(l.leitor,'“'+t+'” vence '+(d?'em '+d+' dias':'hoje')+'.',l.id+'-'+today());
  if(d<0)notificar(l.leitor,'“'+t+'” está atrasado há '+(-d)+' dia(s). Multa: '+money(multa(l))+'.',l.id+'-'+today());
 });
}

/* telas */
function render(){
 $('#login').hidden=!!user;$('#app').hidden=!user;
 if(!user)return;
 $('#who').textContent=user.nome+' ('+({leitor:'Leitor',funcionario:'Funcionário',gerente:'Gerente'})[user.perfil]+')';
 const nn=S.notes.filter(n=>n.leitor===user.nome&&!n.lida).length;
 const T=[['acervo','Acervo'],['emp','Empréstimos'],['res','Reservas'],['not','Notificações'+(nn?' ('+nn+')':'')],['func',(isStaff()?'':'🔒 ')+'Área do funcionário']];
 $('#tabs').innerHTML=T.map(t=>`<button data-act="tab" data-t="${t[0]}" class="${tab===t[0]?'on':''}">${t[1]}</button>`).join('');
 ({acervo:pAcervo,emp:pEmp,res:pRes,not:pNot,func:pFunc})[tab]();
}
function pAcervo(){
 const gs=[...new Set(S.books.map(b=>b.genero))].sort();
 $('#panel').innerHTML=`<div class="row"><label>Buscar título ou autor<input id="q" value="${esc(F.q)}" placeholder="Ex.: Machado"></label>
 <label>Gênero<select id="g"><option value="">Todos</option>${gs.map(g=>`<option ${F.g===g?'selected':''}>${esc(g)}</option>`).join('')}</select></label>
 <label style="grid-auto-flow:column;align-items:center"><input type="checkbox" id="d" ${F.d?'checked':''}> Só disponíveis</label></div><div id="lista" class="grid"></div>`;
 lista();
}
/* funcionalidade 5: busca e filtros em tempo real */
function lista(){
 const q=F.q.toLowerCase();
 const r=S.books.filter(b=>(b.titulo+' '+b.autor).toLowerCase().includes(q)&&(!F.g||b.genero===F.g)&&(!F.d||b.disp));
 $('#lista').innerHTML=r.length?r.map(b=>{
  const ok=podeLer(b);
  return `<article class="book"><h3>${esc(b.titulo)}</h3><div class="meta">${esc(b.autor)} · ${b.ano}<br>${esc(b.genero)} · ISBN ${b.isbn}</div>
  <div><span class="tag ${b.disp?'':'no'}">${b.disp?'Disponível':'Emprestado'}</span><span class="tag ${ok?'':'no'}">${classifTxt(b.classif)}</span></div>
  <div class="actions">${isStaff()?`<button class="ghost" data-act="disp" data-id="${b.id}">Alterar disponibilidade</button>`:
   (b.disp?`<button data-act="emp" data-id="${b.id}" ${ok?'':'disabled'}>Emprestar</button>`:`<button class="alt" data-act="res" data-id="${b.id}" ${ok?'':'disabled'}>Reservar</button>`)}</div></article>`}).join('')
  :'<p>Nenhum livro encontrado. Tente outro termo ou limpe os filtros.</p>';
}
function pEmp(){
 const L=(isStaff()?S.loans:meus()).slice().reverse();
 const bl=!isStaff()&&bloqueado()?'<p class="bad">Novos empréstimos bloqueados até a regularização (atraso ou multa pendente).</p>':'';
 $('#panel').innerHTML=bl+(L.length?`<div class="tw"><table><thead><tr><th>Livro</th>${isStaff()?'<th>Leitor</th>':''}<th>Retirada</th><th>Previsão</th><th>Situação</th><th>Multa</th><th></th></tr></thead><tbody>`+
 L.map(l=>{const m=multa(l),st=l.devolucao?'Devolvido em '+fmt(l.devolucao):atrasado(l)?'<span class="bad">Atrasado</span>':'Em andamento';
 const pend=l.devolucao&&l.multa>0&&!l.pago;
 return `<tr><td>${esc(book(l.livro).titulo)}</td>${isStaff()?`<td>${esc(l.leitor)}</td>`:''}<td>${fmt(l.retirada)}</td><td>${fmt(l.prevista)}</td><td>${st}</td><td>${m?money(m)+(pend?' (pendente)':l.devolucao?' (paga)':''):'—'}</td>
 <td>${isStaff()?(!l.devolucao?`<button data-act="dev" data-id="${l.id}">Registrar devolução</button>`:pend?`<button class="alt" data-act="pagar" data-id="${l.id}">Registrar pagamento</button>`:''):''}</td></tr>`}).join('')+'</tbody></table></div>'
 :'<p>Nenhum empréstimo ainda. Vá ao Acervo e escolha um livro.</p>');
}
function pRes(){
 const R=(isStaff()?S.res:S.res.filter(r=>r.leitor===user.nome)).slice().reverse();
 $('#panel').innerHTML=R.length?R.map(r=>`<div class="card"><b>${esc(book(r.livro).titulo)}</b>${isStaff()?' — '+esc(r.leitor):''}<br>Reservado em ${fmt(r.data)} · <b>${r.status}</b>
 <div class="actions">${r.status==='Ativa'||r.status==='Disponível'?`<button class="ghost" data-act="cancel" data-id="${r.id}">Cancelar reserva</button>`:''}</div></div>`).join(''):'<p>Nenhuma reserva. Reserve livros emprestados no Acervo.</p>';
}
function pNot(){
 const N=S.notes.filter(n=>n.leitor===user.nome);
 $('#panel').innerHTML=(N.length?`<div class="actions" style="margin:0 0 10px"><button class="ghost" data-act="lidas">Marcar todas como lidas</button></div>`+N.map(n=>`<div class="note ${n.lida?'':'new'}"><b>${fmt(n.data)}</b> — ${esc(n.msg)}</div>`).join(''):'<p>Sem notificações. Avisos de prazo e reservas aparecem aqui.</p>');
}
function pFunc(){
 if(!isStaff()){$('#panel').innerHTML='<p class="bad">Acesso restrito: esta área é exclusiva de funcionários.</p>';return toast('Leitores não acessam a área dos funcionários.')}
 const at=S.loans.filter(atrasado).length,mp=S.loans.filter(l=>l.devolucao&&l.multa>0&&!l.pago||atrasado(l)).reduce((s,l)=>s+multa(l),0);
 $('#panel').innerHTML=`<form class="card" id="novo"><h3>Cadastrar livro</h3><div class="row" style="margin-top:10px">
 <label>Título<input name="titulo" required></label><label>Autor<input name="autor" required></label><label>Gênero<input name="genero" required></label>
 <label>Ano<input name="ano" type="number" min="1000" max="2100" required style="width:90px"></label>
 <label>Classificação<select name="classif"><option value="0">Livre</option><option>10</option><option>12</option><option>14</option><option>16</option><option>18</option></select></label>
 <button type="submit">Cadastrar</button></div></form>
 ${user.perfil==='gerente'?`<div class="card"><h3>Relatório</h3><div class="stats" style="margin-top:10px"><div><b>${S.books.length}</b>livros</div><div><b>${S.loans.filter(l=>!l.devolucao).length}</b>empréstimos ativos</div><div><b>${at}</b>atrasados</div><div><b>${S.res.filter(r=>r.status==='Ativa').length}</b>reservas ativas</div><div><b>${money(mp)}</b>em multas</div></div></div>
 <form class="card" id="cfg"><h3>Configurar sistema</h3><div class="row" style="margin-top:10px"><label>Prazo (dias)<input name="prazo" type="number" min="1" max="60" value="${S.cfg.prazo}"></label><label>Multa por dia (R$)<input name="multa" type="number" min="0" step="0.1" value="${S.cfg.multa}"></label><button type="submit">Salvar</button></div></form>`:'<p>Relatórios e configurações são exclusivos do gerente.</p>'}`;
}

/* eventos */
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-act]');if(!el)return;
 const a=el.dataset.act,id=+el.dataset.id;
 if(a==='tab'){tab=el.dataset.t;render()}
 else if(a==='emp')emprestar(id);else if(a==='res')reservar(id);
 else if(a==='dev')devolver(id);else if(a==='pagar')pagar(id);
 else if(a==='disp'){const b=book(id);b.disp=!b.disp;save();lista()}
 else if(a==='cancel'){const r=S.res.find(x=>x.id===id);r.status='Cancelada';save();render();toast('Reserva cancelada.')}
 else if(a==='lidas'){S.notes.forEach(n=>{if(n.leitor===user.nome)n.lida=true});save();render()}
 else if(a==='sair'){user=null;render()}
 else if(a==='tema'){const r=document.documentElement,dark=r.dataset.theme?r.dataset.theme==='dark':matchMedia('(prefers-color-scheme:dark)').matches;r.dataset.theme=dark?'light':'dark'}
});
document.addEventListener('input',e=>{
 if(e.target.id==='q'){F.q=e.target.value;lista()}
 if(e.target.id==='g'){F.g=e.target.value;lista()}
 if(e.target.id==='d'){F.d=e.target.checked;lista()}
 if(e.target.id==='perfil')$('#nascW').hidden=e.target.value!=='leitor';
});
document.addEventListener('submit',e=>{
 e.preventDefault();const f=e.target;
 if(f.id==='login'){
  const p=$('#perfil').value,nasc=$('#nasc').value;
  if(p==='leitor'&&!nasc)return toast('Informe a data de nascimento para aplicar a classificação indicativa.');
  user={perfil:p,nome:$('#nome').value.trim(),nasc:p==='leitor'?nasc:null};tab='acervo';verificarPrazos();render();
 }else if(f.id==='novo'){
  const d=new FormData(f);S.books.push({id:S.nid++,isbn:'978-85-'+Math.floor(1000+Math.random()*9000),titulo:d.get('titulo'),autor:d.get('autor'),genero:d.get('genero'),ano:+d.get('ano'),classif:+d.get('classif'),disp:true});
  save();f.reset();toast('Livro cadastrado no acervo.');
 }else if(f.id==='cfg'){
  const d=new FormData(f);S.cfg={prazo:+d.get('prazo'),multa:+d.get('multa')};save();toast('Configuração salva.');
 }
});
$('#nascW').hidden=false;
render();
