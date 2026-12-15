# Sistema de Processos Juridicos

Este projeto e um site estatico, usado para organizar processos em Kanban, tarefas, prazos, pagamentos, honorarios e dados dos clientes.

## Onde fica cada coisa

- `index.html`: arquivo principal do site. Contem HTML, CSS e JavaScript.
- `legal-ui.js` e `legal-ui.css`: novo painel, ficha em pagina inteira e cadastro de cliente. Reutilizam as operacoes e os dados do arquivo principal.
- `assets/`: fontes Poppins e icones Lucide hospedados junto ao site.
- `firebase-database.rules.json`: regras de seguranca do Realtime Database.
- `LEIA-ME-PROJETO.md`: este arquivo, com as instrucoes para abrir, editar, publicar e configurar o projeto.
- `diagnostico.html`: pagina auxiliar para conferir se o arquivo publicado no GitHub Pages esta atualizando.
- `versao.txt`: arquivo simples usado como prova de deploy/cache.
- `antigo/index.html`: copia de uma versao anterior do site.
- `v2/index.html`: versao de referencia usada antes de virar a pagina principal.
- `mockups/`: materiais locais de referencia visual. Esta pasta nao faz parte do site publicado e fica ignorada no Git.

O site publicado fica em:

https://mayslabs.github.io/processos/

O repositorio no GitHub e:

https://github.com/mayslabs/processos

## Como usar em outro computador pelo OneDrive

1. Entre no OneDrive no outro computador com a mesma conta.
2. Aguarde a pasta sincronizar:
   `Documentos > Site dos processos`
3. Abra a pasta no editor de codigo.
4. Edite `legal-ui.css` para o visual, `legal-ui.js` para as telas e `index.html` para as operacoes existentes.
5. Para publicar alteracoes no site, e necessario fazer commit e push para o GitHub.

Comandos usados normalmente:

```powershell
git status
git add index.html firebase-database.rules.json LEIA-ME-PROJETO.md .gitignore diagnostico.html versao.txt antigo/index.html v2/index.html
git commit -m "Descricao da alteracao"
git push
```

Depois do `git push`, o GitHub Pages costuma levar alguns segundos ou poucos minutos para atualizar.

Antes de publicar, confira sempre:

```powershell
git status
git diff --stat
```

Se aparecer algum arquivo dentro de `mockups/`, nao publique essa pasta. Ela deve ficar somente local.

## Como testar localmente

Voce pode abrir o `index.html` direto no navegador, mas o ideal e rodar um servidor local dentro da pasta:

```powershell
python -m http.server 4180 --bind 127.0.0.1
```

Depois abra:

```text
http://127.0.0.1:4180/index.html
```

## Testes da interface

O arquivo `tests/legal-ui.test.cjs` usa Playwright e Chrome. Ele executa somente com dados sinteticos, bloqueia conexoes externas e nao grava no Firebase. Verifica cadastro, tarefas, anotacoes, financeiro e telas de 320 a 1920 pixels.

Com Playwright instalado no ambiente Node, execute `node tests/legal-ui.test.cjs`. A variavel opcional `CHROME_PATH` permite escolher o navegador. As capturas ficam em `legal-redesign-qa` na pasta temporaria do computador.

Execute tambem `node tests/legal-login.test.cjs` para verificar o layout do login, mostrar/ocultar senha, lembrar e-mail e recuperacao de senha. O teste simula o Firebase e nao envia e-mails reais. As capturas ficam em `legal-login-qa` na pasta temporaria.

## Demonstracao publica

Compartilhe [a demonstracao](https://mayslabs.github.io/processos/?demo=1) para mostrar o sistema sem login. A tela usa somente os exemplos sinteticos de `legal-demo.js`, nao carrega o Firebase e bloqueia conexoes de dados no navegador. As edicoes existem apenas na memoria da pagina e desaparecem ao recarregar ou usar `Restaurar exemplos`.

Com Playwright instalado, `node tests/legal-demo.test.cjs` verifica o isolamento da demo e o fluxo de entrada no ambiente privado.

## Login e permissoes

O login usa Firebase Authentication com e-mail e senha.

"Lembrar de mim" guarda somente o e-mail no navegador. A senha nao e salva pelo site e a sessao continua limitada ao navegador atual. "Esqueci a senha" usa o envio de redefinicao do Firebase para o e-mail informado.

Importante: a senha nunca aparece no Firebase depois que o usuario e criado. Se esquecer a senha, use redefinicao de senha ou crie um novo usuario.

O site tambem verifica permissoes no Realtime Database, no caminho `users`.

Exemplo de usuario admin:

```json
{
  "users": {
    "UID_DO_USUARIO": {
      "name": "Admin",
      "role": "admin",
      "workspaces": {
        "leticia": true,
        "pessoal": true
      }
    }
  }
}
```

Tipos de usuario:

- `admin`: pode acessar, criar, editar e excluir dados nos ambientes liberados.
- `viewer`: consegue visualizar os ambientes liberados, mas nao deve alterar dados.

## Ambientes do sistema

O site foi dividido em dois ambientes:

- `leticia`: ambiente dos processos com a Leticia, com os dados que ja existiam.
- `pessoal`: ambiente para processos pessoais.

Os dados ficam separados no Firebase em:

```text
workspaces/leticia/kanban
workspaces/pessoal/kanban
```

O seletor de ambiente aparece no topo do site para usuarios que tem acesso a mais de um ambiente.

## Estrutura dos dados no Firebase

A raiz do Realtime Database deve ter, pelo menos:

```json
{
  "users": {},
  "workspaces": {
    "leticia": {
      "kanban": "{\"clients\":[],\"globalTags\":[],\"globalTasks\":[]}"
    },
    "pessoal": {
      "kanban": "{\"clients\":[],\"globalTags\":[],\"globalTasks\":[]}"
    }
  }
}
```

Ainda pode existir um campo antigo chamado `kanban` na raiz. Ele foi mantido como compatibilidade/migracao, mas o sistema novo usa `workspaces`.

## Regras do Firebase

As regras ficam no arquivo:

`firebase-database.rules.json`

Para aplicar:

1. Abra o Firebase Console.
2. Va em `Realtime Database`.
3. Abra a aba `Regras`.
4. Substitua todo o conteudo pelo conteudo de `firebase-database.rules.json`.
5. Clique em `Publicar`.

Nao deixe regras assim em producao:

```json
{
  "rules": {
    ".read": true,
    ".write": true
  }
}
```

Isso deixa os dados expostos.

## Funcionalidades principais

- Kanban por colunas.
- Painel lateral de cliente.
- Anotacoes/historico.
- Tarefas do cliente.
- Tarefas internas avulsas, sem cliente.
- Prazos processuais em destaque.
- Pagamentos de cliente em destaque.
- Financeiro com parcelas, pendencias, valores recebidos e alertas laterais.
- Honorarios com campo de valor e calculo percentual.
- Campo de celular com formatacao.
- Separacao entre ambiente `Leticia` e ambiente `Pessoal`.
- Tipos e tribunais especificos para o ambiente `Pessoal`.
- Campo de descricao curta do processo para diferenciar processos da mesma area.
- Campo de parte contraria nos dados do processo.

## Cuidados importantes

- Nao coloque senhas de usuarios neste arquivo.
- Senhas de clientes/GOV.br nao devem ser armazenadas no site.
- Nao publique a pasta `mockups/`.
- Antes de importar JSON no Firebase, exporte um backup.
- Ao mexer em permissoes, confira se o UID do usuario no Authentication e exatamente o mesmo usado em `users`.
- Se trocar/criar usuario no Authentication, o UID muda e precisa ser atualizado no Realtime Database.

## Protecoes de seguranca

O site usa sessao temporaria: ao fechar o navegador, sera necessario entrar novamente. Uma sessao aberta tambem e encerrada automaticamente depois de 1 hora sem atividade.

As regras do banco permitem leitura apenas dos ambientes liberados para o usuario e escrita apenas para administradores. O caminho `users` nao pode ser alterado pelo site; perfis, papeis e ambientes devem ser administrados diretamente no Console do Firebase.

Antes de considerar a configuracao concluida, ainda e necessario fazer no Console do Firebase:

1. Publicar o conteudo de `firebase-database.rules.json` em Realtime Database > Regras.
2. Em Authentication, ativar uma politica de senha forte e a protecao contra descoberta de e-mails.
3. Em Authentication > Configuracoes > Dominios autorizados, manter apenas os dominios realmente usados pelo sistema.
4. Criar o App Check para o dominio publicado e, depois de validar as metricas, exigir App Check no Realtime Database.

O App Check depende de uma chave criada no Console e nao deve ser ativado no codigo antes dessa chave existir, pois isso impediria o site de acessar o banco.

## Publicacao

O site e publicado automaticamente pelo GitHub Pages quando ha `git push` para a branch principal.

Depois de publicar, acesse:

https://mayslabs.github.io/processos/

Se a pagina parecer antiga, atualize com `Ctrl + F5` ou espere alguns minutos.
