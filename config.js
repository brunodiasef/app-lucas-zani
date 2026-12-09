// =====================================================================
// Ligação do app com o banco de dados (Supabase).
// Preencha os dois campos abaixo seguindo o PASSO-A-PASSO (parte 3).
// Enquanto estiverem vazios, o app funciona só no aparelho, como antes.
//
// A "chave pública" (anon / publishable) pode ficar aqui sem problema:
// ela só deixa o app conversar com o banco. Quem protege os dados são as
// regras do banco (arquivo supabase/banco.sql) e o login com Google.
// NUNCA coloque aqui a chave "service_role" ou "secret".
// =====================================================================
window.ZANI_NUVEM = {
  url: '',    // exemplo: 'https://abcdefghijklmnop.supabase.co'
  chave: '',  // exemplo: 'eyJhbGciOi...' ou 'sb_publishable_...'
};
