# Mestre de Campanha — Limbus

Site para mestrar uma campanha com a cara de Limbus Company. A interface roda no GitHub Pages; contas e dados ficam no **Supabase** (gratuito, sem cartão).

## Como funciona

1. Você (mestre) cria uma conta, cria a campanha e edita tudo no painel 🛠.
2. A aba **Convite** mostra um **código de 6 letras**. Mande para os jogadores.
3. Cada jogador cria a própria conta (usuário e senha), clica em **Entrar com código**. **O personagem é automático, pela ordem de entrada**: o 1º jogador a entrar (você, mestre, não conta) é o **Jogador 1**, o 2º é o **Jogador 2**, e assim por diante (até 10).
4. O que você edita aparece para os jogadores sozinho (em poucos segundos), sem enviar arquivo.
5. Carteira, IDs, EGOs, compras e mensagens recebidas ficam salvos **na conta** de cada jogador.
6. Mensagens da caixa podem ir para todos ou para um jogador só.
7. **IDs/EGOs por jogador:** no editor de IDs / EGOs (ou na aba Jogadores) você escolhe "Pertence a" um slot de jogador, mesmo antes de ele entrar. Só o dono vê e possui o item; os outros nunca veem nome, arte ou dados dele.
8. **Cada jogador tem a própria carteira** (Lunacy, tickets, módulos etc.).
9. **Gacha:** se alguém sortear uma ID/EGO que é de **outro** jogador, o item não vai para o dono nem para quem sorteou: **vira Shards** de quem sorteou (quantidade por raridade em Campanha → Shards). O dono, ao sortear o próprio item, fica com ele.

## Painel do mestre (resumo)

- **Arte:** em todo lugar com imagem (banner da janela, banner de cada jogador, pecadores, IDs/EGOs) há um quadro para **arrastar** a imagem e dar **zoom** (barra ou rodinha do mouse). O enquadramento vale para todo o site.
- **IDs / EGOs:** nome, tipo, raridade, pecado, dano, tier, dono, ativo, secreto, ordem, arte, atributos, resistências, efeitos, habilidades (com efeitos), passivas e informações extras. Dá para duplicar, buscar e ver a ficha como o jogador vê.
- **Efeitos** e **Moedas:** você cria os seus. Moedas próprias servem de preço, recompensa e carteira inicial.
- **Backup (opcional):** baixar/restaurar um arquivo, ou voltar a um ponto automático do navegador. Se a conexão cair ao salvar, a edição fica guardada e é reenviada sozinha.

## Segurança (o que o servidor garante)

- **Saldo, extrações, compras, caixa e códigos promocionais são feitos no servidor** (funções em `supabase/schema.sql`). O jogador só *pede* a ação; o servidor confere saldo, limites e sorteia. Editar o JavaScript no navegador não dá moeda nem item.
- O jogador **não lê nem escreve** direto nas tabelas (RLS). Só o mestre da campanha mexe na campanha.
- A campanha chega ao jogador **já filtrada**: pecadores que ele não tem, itens ainda não revelados, mensagens de outros jogadores e **códigos promocionais** nem saem do servidor.
- Um personagem só pode pertencer a uma conta (o banco impede duplicidade) e o jogador não escolhe nem troca o próprio slot. Só o mestre troca, na aba Convite.
- Tentativas de adivinhar o código da campanha ou códigos promocionais são limitadas (10 / 15 por 10 minutos).
- A chave `anon` do Supabase em `config.js` pode ficar pública. **Nunca** coloque a chave `service_role` no site.

## Ligar o banco online (uma vez só, ~10 minutos)

Sem isso o site roda em **modo demonstração** (contas só no seu navegador; bom para testar).

1. Crie uma conta em https://supabase.com e um projeto novo (**New project**; anote a senha do banco, mas o site não usa).
2. **Authentication → Providers → Email**: deixe ativado e **desligue “Confirm email”**. (Os usuários entram só com nome e senha, sem e-mail de verdade.)
3. **SQL Editor → New query**: cole **todo** o arquivo `supabase/schema.sql` e clique em **Run**. Deve terminar sem erro.
4. **Project Settings → API**: copie **Project URL** e a chave **anon public** para o arquivo `config.js`.
5. Suba tudo no GitHub e ative **Settings → Pages**.

Se mudar o `schema.sql` no futuro, rode o arquivo de novo (ele é seguro para repetir).

## Limites

- Não há “esqueci a senha” (não existe e-mail). Se alguém esquecer, cria outra conta e você libera o personagem antigo na aba Convite.
- O mestre enxerga tudo da campanha, inclusive o estado das contas dos jogadores.
- As imagens são guardadas no banco (cada uma até ~0,8 MB depois de comprimida). O plano gratuito do Supabase tem 500 MB.
- Atualização dos jogadores é por consulta a cada 5 s (não é instantânea).
- Ainda não há botão para apagar uma campanha inteira.

## Fonte

`assets/Limbus-Demo.otf` é a versão demo (só A–Z e números) e a licença é para uso pessoal: não monetize o site.
