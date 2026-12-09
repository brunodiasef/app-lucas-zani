/* =====================================================================
   App Lucas Zani — ligação com o banco de dados (Supabase) e login com Google.
   Só entra em ação quando config.js tem a url e a chave do projeto.
   Sem isso, o app continua funcionando só no aparelho, como antes.
   ===================================================================== */
const SUPABASE_JS = { src:'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.min.js',
  sri:'sha384-2zrRDgDHSYB/GN3nFW3fsZXoxEhKIr3N2h63Tc6DEOB9JJdFIu8xMJT2Cph/gBil' };
const COLECOES = ['negocios','corretores','interesse','vendas','tarefas','clientes','imoveis','lancamentos','sitio'];
const ROTULO_COLECAO = { negocios:'a Negociação', corretores:'os corretores', interesse:'o cadastro de interesse', vendas:'o Financeiro', tarefas:'as Tarefas',
  clientes:'os Clientes', imoveis:'os Imóveis', lancamentos:'os Lançamentos', sitio:'o Sítio' };
const CHAVE_INTERESSE_SITE = 'zani-interesse-site';
const NV = { cli:null, user:null, email:'', papel:null, versoes:{}, enviados:{}, vitrineEnviada:{}, statusEnviado:{},
  agendado:null, gravando:false, deNovo:false, envios:new Map(), urls:{}, membros:null, semRede:false };
const nuvemConfigurada = () => !!(window.ZANI_NUVEM && ZANI_NUVEM.url && ZANI_NUVEM.chave);
const nuvemEquipe = () => NV.papel==='admin' || NV.papel==='corretor';
const nuvemCliente = () => NV.papel==='cliente';
const nuvemEhAdmin = () => NV.papel==='admin';

/* ---------- datas: o app usa Date, o banco guarda texto ---------- */
function paraBanco(v){ return JSON.parse(JSON.stringify(v ?? null, function(k,x){ const b = this[k]; return b instanceof Date ? { __data: b.getTime() } : x; })); }
function doBanco(v){ return JSON.parse(JSON.stringify(v ?? null), (k,x) => x && typeof x==='object' && x.__data!==undefined && Object.keys(x).length===1 ? new Date(x.__data) : x); }
const textoDe = v => JSON.stringify(paraBanco(v));

/* ---------- partes do app ---------- */
function lerColecao(nome){
  if (nome==='sitio'){ const s = estado.sitio; return { parte:s.parte, lancamentos:s.lancamentos, acertos:s.acertos }; }
  return estado[nome];
}
function porColecao(nome, conteudo){
  const v = doBanco(conteudo);
  if (nome==='sitio'){ if (v && typeof v==='object') Object.assign(estado.sitio, { parte: v.parte ?? estado.sitio.parte, lancamentos: v.lancamentos || [], acertos: v.acertos || [] }); }
  else if (Array.isArray(v)) estado[nome] = v;
}

/* ---------- carregar a biblioteca ---------- */
function carregarScript({ src, sri }){
  return new Promise((ok, erro) => {
    if (window.supabase?.createClient) return ok();
    const s = document.createElement('script'); s.src = src; s.integrity = sri; s.crossOrigin = 'anonymous';
    s.onload = ok; s.onerror = () => erro(new Error('Não foi possível carregar a biblioteca do Supabase.'));
    document.head.appendChild(s);
  });
}

/* ---------- telas de entrada ---------- */
const ICONE_GOOGLE = `<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`;
function cartaoNuvem(miolo){
  document.body.classList.add('na-entrada');
  $('#entrada').innerHTML = `<div class="entrada-card">
    <div class="entrada-marca"><div class="logo">Z</div><div><b>Zani Imóveis</b><small>Aplicativo da imobiliária</small></div></div>
    ${miolo}</div>`;
}
function telaCarregando(msg='Carregando...'){ cartaoNuvem(`<p class="sub" style="margin:8px 0" role="status">${esc(msg)}</p>`); }
function telaLogin(erro=''){
  const pend = lerInteresseGuardado();
  cartaoNuvem(`${pend?.imovel ? `<div class="entrada-imovel"><b>Imóvel de interesse</b>${esc(pend.imovel)}</div>` : ''}
    <h2>Entrar</h2><p class="sub">Use a sua conta Google. Clientes e equipe da imobiliária entram pelo mesmo botão.</p>
    ${erro ? `<p class="erro" role="alert">${esc(erro)}</p>` : ''}
    <button class="btn btn-google" type="button" data-nv-google>${ICONE_GOOGLE}<span>Entrar com Google</span></button>
    <p class="entrada-nota">Seus dados ficam guardados num banco protegido. Cada pessoa só vê o que tem permissão para ver.</p>`);
}
function telaSemAcesso(msg){
  cartaoNuvem(`<h2>Não foi possível entrar</h2><p class="sub">${esc(msg)}</p>
    <button class="btn" type="button" data-nv-sair>Entrar com outra conta</button>`);
}
// Cliente que entra pela primeira vez: nome e celular
function telaPrimeiroCliente(erro=''){
  const nomeGoogle = limparTexto(NV.user?.user_metadata?.full_name || NV.user?.user_metadata?.name || '');
  const pend = lerInteresseGuardado();
  cartaoNuvem(`${pend?.imovel ? `<div class="entrada-imovel"><b>Imóvel de interesse</b>${esc(pend.imovel)}</div>` : ''}
    <form id="form-nv-cliente" novalidate>
      <h2>Primeiro acesso</h2><p class="sub">Confirme o seu nome e o seu celular para a Zani Imóveis falar com você.</p>
      <label>Seu nome<input id="nv-nome" type="text" autocomplete="name" value="${esc(nomeGoogle)}" placeholder="Nome e sobrenome"></label>
      <label>Celular com DDD<input id="nv-tel" type="tel" inputmode="tel" autocomplete="tel" placeholder="(27) 90000-0000"></label>
      <p class="erro" role="alert" ${erro?'':'hidden'}>${esc(erro)}</p>
      <button class="btn" type="submit">Continuar</button>
      <div class="entrada-links"><button type="button" data-nv-sair>Usar outra conta</button></div>
    </form>`);
}
// Primeira vez da equipe: o banco está vazio
function telaPrimeiraEquipe(){
  cartaoNuvem(`<h2>Banco de dados novo</h2>
    <p class="sub">Esta é a primeira entrada da equipe. Como você quer começar?</p>
    <button class="btn" type="button" data-nv-inicio="zero" style="margin-bottom:10px">Começar do zero</button>
    <button class="btn sec" type="button" data-nv-inicio="aparelho" style="width:100%">Enviar os cadastros deste aparelho</button>
    <p class="entrada-nota">"Começar do zero" apaga os exemplos de demonstração. "Enviar os cadastros deste aparelho" leva para o banco tudo o que está no app neste aparelho, inclusive os exemplos.</p>`);
}

/* ---------- interesse que veio do site (sobrevive ao vai e volta do login do Google) ---------- */
function guardarInteresseSite(){
  if (!location.hash.startsWith('#interesse')) return;
  let imovel = '', det = null;
  try { const p = new URLSearchParams(location.hash.split('?')[1] || ''); imovel = limparTexto(p.get('imovel') || ''); det = imovel ? lerDetalheSite(p) : null; } catch(e){}
  try { history.replaceState(null, '', location.pathname + location.search); } catch(e){}
  if (imovel) try { sessionStorage.setItem(CHAVE_INTERESSE_SITE, JSON.stringify({ imovel, det })); } catch(e){}
}
function lerInteresseGuardado(){ try { return JSON.parse(sessionStorage.getItem(CHAVE_INTERESSE_SITE) || 'null'); } catch(e){ return null; } }
function esquecerInteresseGuardado(){ try { sessionStorage.removeItem(CHAVE_INTERESSE_SITE); } catch(e){} }
function nuvemInteresseSite(){ // chamado quando o endereço muda com o app aberto
  guardarInteresseSite();
  if (nuvemCliente()) usarInteresseGuardado();
  else if (!NV.user) telaLogin();
  return false;
}

/* ---------- início ---------- */
async function iniciarNuvem(){
  window.NV_ATIVO = true;
  guardarInteresseSite();
  telaCarregando();
  try { await carregarScript(SUPABASE_JS); }
  catch(e){ return telaSemAcesso('Sem conexão com a internet. Confira a internet e abra o app de novo.'); }
  NV.cli = supabase.createClient(ZANI_NUVEM.url, ZANI_NUVEM.chave, { auth:{ persistSession:true, autoRefreshToken:true, detectSessionInUrl:true, flowType:'pkce' } });
  NV.cli.auth.onAuthStateChange((ev) => { if (ev==='SIGNED_OUT') { limparAparelho(); location.replace(location.pathname); } });
  let sessao = null;
  try { sessao = (await NV.cli.auth.getSession()).data.session; } catch(e){}
  if (!sessao) return telaLogin(erroDoEndereco());
  await entrarComSessao(sessao);
}
function erroDoEndereco(){ // o Google devolveu um erro no endereço (ex.: a pessoa cancelou)
  const p = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.slice(1));
  const e = p.get('error_description') || h.get('error_description');
  if (e){ try { history.replaceState(null, '', location.pathname); } catch(x){} return 'A entrada com o Google não foi concluída. Tente de novo.'; }
  return '';
}
async function entrarComSessao(sessao){
  NV.user = sessao.user;
  NV.email = (sessao.user.email || '').toLowerCase();
  if (sessao.user.app_metadata?.provider !== 'google'){ await NV.cli.auth.signOut(); return telaLogin('Entre com a sua conta Google.'); }
  telaCarregando('Abrindo os seus dados...');
  const r = await NV.cli.from('membros').select('papel,nome').eq('email', NV.email).maybeSingle();
  if (r.error) return telaSemAcesso('Não foi possível falar com o banco de dados. Confira a internet e tente de novo.');
  if (r.data){ NV.papel = r.data.papel; return carregarEquipe(); }
  NV.papel = 'cliente';
  return carregarCliente();
}
function abrirApp(sessao, cliente=null){
  Object.assign(estado.acesso, { sessao, cliente });
  Object.assign(estado, { entrada:null, aba:'zani', menu:'inicio', mais:false, janela:null, imovelAberto:null, unidade:null, filtrosAbertos:false });
  $('#entrada').innerHTML = '';
  render();
}

/* =====================================================================
   EQUIPE DA IMOBILIÁRIA
   ===================================================================== */
async function carregarEquipe(){
  const r = await NV.cli.from('colecoes').select('nome,conteudo,versao');
  if (r.error) return telaSemAcesso('Não foi possível abrir os dados da imobiliária. Tente de novo em instantes.');
  if (!r.data.length) return telaPrimeiraEquipe();
  r.data.forEach(l => { porColecao(l.nome, l.conteudo); NV.versoes[l.nome] = l.versao; NV.enviados[l.nome] = textoDe(l.conteudo); });
  await carregarArquivosNuvem();
  abrirApp('imobiliaria');
  sincronizarPortal().catch(e => console.warn('Portal', e));
  setInterval(() => buscarMudancas().catch(()=>{}), 30000);
  setInterval(() => sincronizarPortal().catch(()=>{}), 60000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState==='visible') buscarMudancas().catch(()=>{}); });
}
async function comecarEquipe(modo){
  telaCarregando('Preparando o banco de dados...');
  if (modo==='zero'){
    const hoje = isoData(new Date());
    Object.assign(estado, { negocios:[], interesse:[], vendas:[], tarefas:[], clientes:[], imoveis:[], lancamentos:[],
      corretores:[{ id:1, nome:'Lucas Zani', creci:'', funcao:'Administrador', tel:'', email:NV.email, inicio:hoje }] });
    Object.assign(estado.sitio, { lancamentos:[], acertos:[] });
  }
  await trocarArquivosPorEndereco();
  for (const nome of COLECOES){
    const conteudo = paraBanco(lerColecao(nome));
    const r = await NV.cli.rpc('salvar_colecao', { p_nome:nome, p_conteudo:conteudo, p_versao:0 });
    if (r.error) return telaSemAcesso('Não foi possível gravar no banco de dados. Tente de novo.');
    if (r.data==null) return carregarEquipe(); // outra pessoa da equipe começou ao mesmo tempo: usa o que ela gravou
    NV.versoes[nome] = r.data; NV.enviados[nome] = JSON.stringify(conteudo);
  }
  await publicarVitrine();
  abrirApp('imobiliaria');
  setInterval(() => buscarMudancas().catch(()=>{}), 30000);
  setInterval(() => sincronizarPortal().catch(()=>{}), 60000);
}

/* ---------- gravar ---------- */
// Chamado a cada mudança no app (render): espera um pouco e grava só o que mudou.
function nuvemAgendar(){
  if (!nuvemEquipe() || !estado.acesso?.sessao) return;
  clearTimeout(NV.agendado); NV.agendado = setTimeout(() => gravarMudancas().catch(e => console.warn('Gravar', e)), 700);
}
async function gravarMudancas(){
  if (NV.gravando){ NV.deNovo = true; return; }
  NV.gravando = true;
  try {
    await trocarArquivosPorEndereco();
    let conflito = false, vitrine = false, status = false;
    for (const nome of COLECOES){
      const conteudo = paraBanco(lerColecao(nome)), txt = JSON.stringify(conteudo);
      if (txt === NV.enviados[nome]) continue;
      const r = await NV.cli.rpc('salvar_colecao', { p_nome:nome, p_conteudo:conteudo, p_versao: NV.versoes[nome] || 0 });
      if (r.error){ marcarSemRede(true); setTimeout(nuvemAgendar, 10000); return; }
      marcarSemRede(false);
      if (r.data==null){ await trazerColecao(nome); conflito = true; avisar(`Outra pessoa da equipe mudou ${ROTULO_COLECAO[nome]} ao mesmo tempo. O app trouxe a versão mais nova: confira e refaça a sua mudança, se precisar.`); continue; }
      NV.versoes[nome] = r.data; NV.enviados[nome] = txt;
      if (nome==='imoveis' || nome==='lancamentos') vitrine = true;
      if (['negocios','clientes','vendas','corretores'].includes(nome)) status = true;
    }
    if (vitrine) await publicarVitrine();
    if (status) await publicarStatus();
    if (conflito) redesenharSePuder();
  } finally {
    NV.gravando = false;
    if (NV.deNovo){ NV.deNovo = false; nuvemAgendar(); }
  }
}
async function trazerColecao(nome){
  const r = await NV.cli.from('colecoes').select('conteudo,versao').eq('nome', nome).maybeSingle();
  if (r.error || !r.data) return;
  porColecao(nome, r.data.conteudo); NV.versoes[nome] = r.data.versao; NV.enviados[nome] = textoDe(r.data.conteudo);
}
// Outra pessoa gravou: traz o que mudou (sem mexer no que esta pessoa ainda não gravou)
async function buscarMudancas(){
  if (!nuvemEquipe() || NV.gravando) return;
  const r = await NV.cli.from('colecoes').select('nome,versao');
  if (r.error){ marcarSemRede(true); return; }
  marcarSemRede(false);
  let mudou = false;
  for (const l of r.data){
    if (l.versao === NV.versoes[l.nome]) continue;
    if (textoDe(lerColecao(l.nome)) !== NV.enviados[l.nome]) continue; // há mudança local esperando para gravar
    await trazerColecao(l.nome); mudou = true;
  }
  if (mudou){ await carregarArquivosNuvem(); redesenharSePuder(); }
}
const redesenharSePuder = () => { if (!estado.janela && !estado.unidade && estado.imovelAberto==null && !estado.filtrosAbertos) render(); };
function marcarSemRede(sem){
  if (NV.semRede === sem) return; NV.semRede = sem;
  document.querySelector('.faixa-rede')?.remove();
  if (sem) document.body.insertAdjacentHTML('beforeend', '<div class="faixa-rede" role="status">Sem conexão: as mudanças serão gravadas assim que a internet voltar.</div>');
}

/* ---------- fotos e vídeos ---------- */
// No envio, a foto aparece na hora (arquivo do aparelho) e sobe para o banco em segundo plano.
function nuvemEnviarArquivo(id, f){
  const ext = (f.name.split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,5) || (f.type.startsWith('video/') ? 'mp4' : 'jpg');
  const caminho = `${new Date().getFullYear()}/${id}.${ext}`;
  const envio = NV.cli.storage.from('imoveis').upload(caminho, f, { contentType: f.type || undefined, upsert:false, cacheControl:'31536000' })
    .then(r => { if (r.error) throw r.error; NV.urls[id] = NV.cli.storage.from('imoveis').getPublicUrl(caminho).data.publicUrl; })
    .catch(e => { console.warn('Envio', e); avisar('Não foi possível enviar um arquivo para o banco. Confira a internet e envie de novo.'); })
    .finally(() => NV.envios.delete(id));
  NV.envios.set(id, envio);
}
// Antes de gravar, troca "arq:..." pelo endereço do arquivo no banco
async function trocarArquivosPorEndereco(){
  if (NV.envios.size) await Promise.all([...NV.envios.values()]);
  const troca = u => (typeof u==='string' && u.startsWith('arq:') && NV.urls[u.slice(4)]) ? NV.urls[u.slice(4)] : u;
  const naoEnviado = u => typeof u==='string' && u.startsWith('arq:') && !NV.urls[u.slice(4)];
  for (const i of estado.imoveis){
    i.foto = troca(i.foto);
    if (Array.isArray(i.fotosEnviadas)) i.fotosEnviadas = i.fotosEnviadas.map(troca).filter(u => !naoEnviado(u) || ARQ[u.slice(4)]);
    if (Array.isArray(i.videos)) i.videos = i.videos.map(troca);
  }
  const D = estado.janela?.d; // formulário aberto
  if (D && Array.isArray(D.fotos)){ D.fotos = D.fotos.map(troca); D.videos = (D.videos||[]).map(troca); }
}
async function carregarArquivosNuvem(){ try { await carregarArquivos(); } catch(e){} } // arquivos antigos deste aparelho, se houver

/* ---------- vitrine (o que os clientes podem ver) ---------- */
function vitrineImoveis(){ return estado.imoveis.map(i => { const { cliente, captador, ...resto } = i; return resto; }); }
function vitrineLancamentos(){ return estado.lancamentos.map(l => ({ ...l, unidades: (l.unidades||[]).map(u => { const { cliente, ...resto } = u; return resto; }) })); }
async function publicarVitrine(){
  for (const [nome, conteudo] of [['imoveis', paraBanco(vitrineImoveis())], ['lancamentos', paraBanco(vitrineLancamentos())]]){
    const txt = JSON.stringify(conteudo); if (txt === NV.vitrineEnviada[nome]) continue;
    const r = await NV.cli.from('vitrine').upsert({ nome, conteudo, atualizado_em:new Date().toISOString() });
    if (!r.error) NV.vitrineEnviada[nome] = txt;
  }
}

/* ---------- portal do cliente: o que a equipe recebe e devolve ---------- */
function cadastroParaPortal(c){
  return { nome:c.nome, tel:c.tel||'', email:c.email||'', nascimento:c.nascimento||'', perfil:c.perfil||'Comprador', busca:c.busca||null, interesse:c.interesse||'', pre:!!c.pre };
}
function renomearCliente(antigo, novo){
  if (!antigo || antigo===novo) return;
  estado.negocios.forEach(x=>{ if (x.cliente===antigo) x.cliente = novo; });
  estado.vendas.forEach(x=>{ if (x.cliente===antigo) x.cliente = novo; });
  estado.imoveis.forEach(x=>{ if (x.cliente===antigo) x.cliente = novo; });
  estado.interesse.forEach(x=>{ if (x.cliente===antigo) x.cliente = novo; });
  estado.tarefas.forEach(t=>{ if (t.preCli===antigo){ t.preCli = novo; t.titulo = `Completar cadastro de ${novo}`; } });
}
function nomeLivre(nome, tel){
  if (!clientePorNome(nome)) return nome;
  const fim = soDigitos(tel).slice(-4); const outro = `${nome} (${fim || 'site'})`;
  return clientePorNome(outro) ? `${nome} (${Date.now().toString(36).slice(-4)})` : outro;
}
async function sincronizarPortal(){
  if (!nuvemEquipe()) return;
  const [cads, ints] = await Promise.all([
    NV.cli.from('portal_clientes').select('user_id,email,cadastro,atualizado_em'),
    NV.cli.from('portal_interesses').select('id,user_id,imovel,det,criado_em').eq('recebido', false).order('id'),
  ]);
  if (cads.error || ints.error) return;
  let mudou = false; const hoje = isoData(new Date());
  for (const p of cads.data){
    const cad = p.cadastro || {}; const nomeNovo = limparTexto(cad.nome) || 'Cliente do site', tel = limparTexto(cad.tel);
    let c = estado.clientes.find(x => x.uid === p.user_id);
    if (!c && soDigitos(tel).length >= 10) c = estado.clientes.find(x => !x.uid && soDigitos(x.tel) === soDigitos(tel));
    if (!c){
      c = { nome: nomeLivre(nomeNovo, tel), tel, email: p.email, nascimento: limparTexto(cad.nascimento).slice(0,10), perfil: limparTexto(cad.perfil) || 'Comprador',
        origem:'Site', captador:null, cadastro:hoje, notas:[], interesse: limparTexto(cad.interesse), pre:true, uid:p.user_id, portalSinc:p.atualizado_em };
      if (cad.busca && typeof cad.busca==='object') c.busca = cad.busca;
      estado.clientes.push(c);
      estado.tarefas.push({ id:Date.now()+Math.floor(Math.random()*1000), titulo:`Completar cadastro de ${c.nome}`, quando:new Date(Date.now()-1000), feita:false, preCli:c.nome });
      mudou = true; continue;
    }
    if (!c.uid){ c.uid = p.user_id; c.email = c.email || p.email; mudou = true; }
    if (c.portalSinc !== p.atualizado_em){ // o cliente mudou o próprio cadastro
      if (c.portalSinc){ // não é a primeira ligação: copia o que o cliente preencheu
        const antigo = c.nome, novo = nomeNovo===antigo || !clientePorNome(nomeNovo) ? nomeNovo : antigo;
        renomearCliente(antigo, novo);
        Object.assign(c, { nome:novo, tel: tel || c.tel, nascimento: limparTexto(cad.nascimento).slice(0,10) || c.nascimento, perfil: limparTexto(cad.perfil) || c.perfil });
        if (cad.busca && typeof cad.busca==='object') c.busca = cad.busca;
        if (limparTexto(cad.recado)) { c.notas = c.notas || []; c.notas.unshift({ data:hoje, texto:'Recado do cliente: ' + limparTexto(cad.recado) }); }
      }
      c.portalSinc = p.atualizado_em; mudou = true;
    }
  }
  const recebidos = [];
  for (const it of ints.data){
    const c = estado.clientes.find(x => x.uid === it.user_id); if (!c) continue;
    const imovel = limparTexto(it.imovel) || 'A definir';
    if (!estado.negocios.some(n => n.cliente===c.nome && n.imovel===imovel)){
      const semImovel = estado.negocios.find(n => n.cliente===c.nome && n.imovel==='A definir' && n.etapa==='interessado');
      const det = it.det && typeof it.det==='object' ? it.det : null;
      if (semImovel && imovel!=='A definir'){ semImovel.imovel = imovel; if (det) semImovel.det = det; }
      else estado.negocios.push({ id:Date.now()+it.id, cliente:c.nome, tel:c.tel, imovel, origem:'Site', etapa:'interessado', ...(det ? { det } : {}) });
      mudou = true;
    }
    recebidos.push(it.id);
  }
  if (recebidos.length) await NV.cli.from('portal_interesses').update({ recebido:true }).in('id', recebidos);
  if (mudou){ redesenharSePuder(); nuvemAgendar(); avisarNovidadesPortal(recebidos.length); }
  await publicarStatus();
}
function avisarNovidadesPortal(n){ if (n) avisar(n===1 ? 'Chegou 1 interesse novo de cliente pelo app.' : `Chegaram ${n} interesses novos de clientes pelo app.`); }
// O que cada cliente vê sobre o próprio atendimento
async function publicarStatus(){
  if (!nuvemEquipe()) return;
  for (const c of estado.clientes.filter(x => x.uid)){
    const cor = id => { const k = corretor(id); return k ? { id:k.id, nome:k.nome, tel:k.tel||'' } : null; };
    const conteudo = paraBanco({
      cadastro: cadastroParaPortal(c),
      negocios: estado.negocios.filter(n => n.cliente===c.nome).map(n => ({ id:n.id, imovel:n.imovel, etapa:n.etapa, det:n.det||null, corretor: n.corretor ? cor(n.corretor) : null,
        reuniao: n.reuniao ? { quando:n.reuniao.quando, local:n.reuniao.local||'' } : null })),
      compras: estado.vendas.filter(v => v.cliente===c.nome).map(v => ({ imovel:v.imovel, data:v.data })),
    });
    const txt = JSON.stringify(conteudo); if (txt === NV.statusEnviado[c.uid]) continue;
    const r = await NV.cli.from('portal_status').upsert({ user_id:c.uid, conteudo, atualizado_em:new Date().toISOString() });
    if (!r.error) NV.statusEnviado[c.uid] = txt;
  }
}

/* ---------- tela "Acesso" (só o administrador) ---------- */
async function carregarMembros(){
  const r = await NV.cli.from('membros').select('email,nome,papel').order('papel').order('email');
  NV.membros = r.error ? [] : r.data; redesenharSePuder();
}
function nuvemTelaAcesso(){
  if (NV.membros===null){ carregarMembros(); return '<p class="dica-ni">Carregando...</p>'; }
  const linha = m => `<div class="linha-acesso"><div><b>${esc(m.nome || m.email)}</b><small>${esc(m.email)} · ${m.papel==='admin' ? 'Administrador' : 'Equipe'}</small></div>
    ${m.email===NV.email ? '<span class="dica-ni" style="margin:0">Você</span>' : `<button class="btn sec peq" data-nv-tira="${esc(m.email)}">Tirar acesso</button>`}</div>`;
  return `<p class="dica-ni" style="margin-top:0">Só os e-mails do Google desta lista entram como equipe e veem os dados da imobiliária. Qualquer outra pessoa que entrar vira cliente e vê só o próprio atendimento.</p>
    <div class="lista-acesso">${NV.membros.map(linha).join('')}</div>
    <div class="add-acesso">
      <label>E-mail do Google<input id="nv-email" type="email" autocomplete="off" placeholder="nome@gmail.com"></label>
      <label>Nome<input id="nv-mnome" type="text" autocomplete="off" placeholder="Nome da pessoa"></label>
      <label>Função<select id="nv-papel" class="sel-f"><option value="corretor">Equipe</option><option value="admin">Administrador</option></select></label>
      <button class="btn" data-nv-add>Dar acesso</button>
    </div>`;
}
async function adicionarMembro(){
  const email = ($('#nv-email')?.value || '').trim().toLowerCase(), nome = limparTexto($('#nv-mnome')?.value || ''), papel = $('#nv-papel')?.value==='admin' ? 'admin' : 'corretor';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return avisar('Digite um e-mail válido.');
  const r = await NV.cli.from('membros').upsert({ email, nome: nome || null, papel });
  if (r.error) return avisar('Não foi possível dar o acesso. Só o administrador pode fazer isso.');
  avisar(`${email} agora entra como ${papel==='admin' ? 'administrador' : 'equipe'}.`);
  await carregarMembros();
}
async function tirarMembro(email){
  if (NV.confirmarTira !== email){ NV.confirmarTira = email; avisar(`Toque de novo em "Tirar acesso" para confirmar: ${email} não vai mais ver os dados da imobiliária.`); setTimeout(()=>{ if (NV.confirmarTira===email) NV.confirmarTira = null; }, 6000); return; }
  NV.confirmarTira = null;
  const r = await NV.cli.from('membros').delete().eq('email', email);
  if (r.error) return avisar('Não foi possível tirar o acesso.');
  avisar(`${email} não tem mais acesso aos dados da imobiliária.`);
  await carregarMembros();
}

/* =====================================================================
   CLIENTE (quem entra pelo site)
   ===================================================================== */
async function carregarCliente(){
  window.NV_CLIENTE = true;
  const meu = await NV.cli.from('portal_clientes').select('cadastro,atualizado_em').eq('user_id', NV.user.id).maybeSingle();
  if (meu.error) return telaSemAcesso('Não foi possível abrir o seu cadastro. Confira a internet e tente de novo.');
  if (!meu.data) return telaPrimeiroCliente();
  NV.meuCadastro = meu.data;
  await montarCliente();
  abrirApp('cliente', estado.clientes[0].nome);
  usarInteresseGuardado();
  setInterval(() => montarCliente().then(redesenharSePuder).catch(()=>{}), 60000);
}
async function criarCadastroCliente(){
  const nome = nomeProprio(limparTexto($('#nv-nome')?.value || '')), dig = soDigitos($('#nv-tel')?.value || '');
  if (nome.length < 3) return telaPrimeiroCliente('Digite o seu nome.');
  if (dig.length < 10 || dig.length > 11) return telaPrimeiroCliente('Digite o celular com DDD (10 ou 11 números).');
  const cadastro = { nome, tel: formatarTel(dig), email: NV.email, perfil:'Comprador', pre:true };
  const r = await NV.cli.from('portal_clientes').insert({ email: NV.email, cadastro });
  if (r.error) return telaPrimeiroCliente('Não foi possível salvar. Tente de novo.');
  return carregarCliente();
}
// Monta o app do cliente só com o que é dele
async function montarCliente(){
  const [vit, st, meu] = await Promise.all([
    NV.cli.from('vitrine').select('nome,conteudo'),
    NV.cli.from('portal_status').select('conteudo,atualizado_em').eq('user_id', NV.user.id).maybeSingle(),
    NV.cli.from('portal_clientes').select('cadastro,atualizado_em').eq('user_id', NV.user.id).maybeSingle(),
  ]);
  if (meu.data) NV.meuCadastro = meu.data;
  const status = st.data ? doBanco(st.data.conteudo) : null;
  const doPortal = NV.meuCadastro.cadastro || {};
  const daEquipe = status?.cadastro;
  const usarEquipe = daEquipe && st.data && new Date(st.data.atualizado_em) > new Date(NV.meuCadastro.atualizado_em);
  const eu = { ...doPortal, ...(usarEquipe ? daEquipe : {}), pre: daEquipe ? !!daEquipe.pre : doPortal.pre !== false, notas:[] };
  eu.nome = limparTexto(eu.nome) || 'Cliente';
  const v = {}; (vit.data || []).forEach(l => v[l.nome] = doBanco(l.conteudo));
  const cors = new Map();
  const negs = (status?.negocios || []).map(n => { if (n.corretor) cors.set(n.corretor.id, { ...n.corretor, creci:'', funcao:'Corretor' });
    return { id:n.id, cliente:eu.nome, tel:eu.tel, imovel:n.imovel, etapa:n.etapa, det:n.det || undefined, corretor:n.corretor?.id, reuniao:n.reuniao || undefined, origem:'Site' }; });
  // interesses enviados que a equipe ainda não recebeu também aparecem
  (NV.pendentes || []).forEach(p => { if (!negs.some(n => n.imovel===p.imovel)) negs.push({ id:p.id, cliente:eu.nome, tel:eu.tel, imovel:p.imovel, etapa:'interessado', det:p.det || undefined, origem:'Site' }); });
  Object.assign(estado, {
    clientes:[eu], negocios:negs, corretores:[...cors.values()], interesse:[], tarefas:[],
    vendas:(status?.compras || []).map(c => ({ cliente:eu.nome, imovel:c.imovel, data:c.data, valor:0, pagamentos:[] })),
    imoveis: Array.isArray(v.imoveis) ? v.imoveis : [], lancamentos: Array.isArray(v.lancamentos) ? v.lancamentos : [],
  });
  estado.acesso.cliente = eu.nome;
}
function usarInteresseGuardado(){
  const pend = lerInteresseGuardado(); if (!pend?.imovel) return;
  esquecerInteresseGuardado();
  registrarInteresse(pend.imovel, pend.det);
  estado.menu = 'negociacao'; render();
}
// "Tenho interesse": manda para a equipe
async function nuvemInteresse(imovel, det){
  if (!nuvemCliente() || !imovel || imovel==='A definir') return;
  NV.pendentes = NV.pendentes || [];
  NV.pendentes.push({ id:Date.now(), imovel, det });
  const r = await NV.cli.from('portal_interesses').insert({ imovel: limparTexto(imovel).slice(0,200), det: det || null });
  if (r.error) avisar('Não foi possível enviar o seu interesse. Confira a internet e toque em "Tenho interesse" de novo.');
}
// O cliente salvou o próprio cadastro
async function nuvemClienteSalvou(){
  if (!nuvemCliente()) return;
  const eu = estado.clientes[0]; if (!eu) return;
  const nota = (eu.notas||[])[0], novo = nota && nota !== NV.recadoEnviado; // só manda o recado escrito agora
  if (novo) NV.recadoEnviado = nota;
  const cadastro = { ...cadastroParaPortal(eu), recado: novo ? limparTexto(nota.texto || '') : '' };
  const r = await NV.cli.from('portal_clientes').update({ cadastro, atualizado_em:new Date().toISOString() }).eq('user_id', NV.user.id);
  if (r.error) avisar('Não foi possível salvar o seu cadastro. Confira a internet e tente de novo.');
  else { const m = await NV.cli.from('portal_clientes').select('cadastro,atualizado_em').eq('user_id', NV.user.id).maybeSingle(); if (m.data) NV.meuCadastro = m.data; }
}

/* ---------- sair ---------- */
function limparAparelho(){ // ao sair, nada da imobiliária fica guardado neste aparelho
  try { localStorage.removeItem(CHAVE_DADOS); localStorage.removeItem(CHAVE_ACESSO); sessionStorage.clear(); } catch(e){}
  try { indexedDB.deleteDatabase('zani-arquivos'); } catch(e){}
}
async function nuvemSair(){
  telaCarregando('Saindo...');
  try { await NV.cli.auth.signOut(); } catch(e){}
  limparAparelho(); location.replace(location.pathname);
}

/* ---------- cliques e formulários das telas da nuvem ---------- */
document.addEventListener('click', e => {
  if (!window.NV_ATIVO) return;
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.nvGoogle!==undefined){
    b.disabled = true;
    NV.cli.auth.signInWithOAuth({ provider:'google', options:{ redirectTo: location.origin + location.pathname, queryParams:{ prompt:'select_account' } } })
      .then(r => { if (r.error){ b.disabled = false; telaLogin('Não foi possível abrir o Google. Tente de novo.'); } });
  }
  else if (b.dataset.nvSair!==undefined) nuvemSair();
  else if (b.dataset.nvInicio) comecarEquipe(b.dataset.nvInicio);
  else if (b.dataset.nvAdd!==undefined) adicionarMembro();
  else if (b.dataset.nvTira) tirarMembro(b.dataset.nvTira);
});
document.addEventListener('submit', e => {
  if (e.target.id !== 'form-nv-cliente') return;
  e.preventDefault(); const bt = e.target.querySelector('[type=submit]'); if (bt) bt.disabled = true;
  criarCadastroCliente();
});
