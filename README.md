# RBLX AI — Assistente para Roblox Studio (MVP local)

Um protótipo de assistente em português que conversa com um modelo compatível com a API Chat Completions e com o servidor MCP integrado ao Roblox Studio.

## Requisitos

- Windows 10/11
- Node.js 20 ou superior
- Roblox Studio atualizado
- Chave de API de um provedor compatível com `/v1/chat/completions`

O protótipo não precisa de `npm install`; usa somente módulos nativos do Node.js.

## Iniciar

1. No Roblox Studio, abra **Assistant → Manage MCP Servers** e ative **Enable Studio as MCP server**. Deixe um projeto aberto.
2. Copie `.env.example` para `.env` e preencha `MODEL_API_KEY` com sua chave. Nunca compartilhe esse arquivo.
3. Abra um terminal nesta pasta e rode:

   ```powershell
   node server.mjs
   ```

4. Acesse <http://127.0.0.1:4173> e clique em **Roblox Studio** na barra lateral para conectar.

## Publicar o código no GitHub

O projeto já tem um `.gitignore` que exclui `.env`. Nunca envie sua chave de API para o GitHub.

1. Crie uma conta ou entre em [github.com](https://github.com).
2. No GitHub, clique em **New repository**. Dê o nome `rblx-ai`. Para um primeiro protótipo, escolha **Private**. Não marque as opções de criar README, `.gitignore` ou licença, porque esses arquivos já estão nesta pasta.
3. Abra o PowerShell e entre na pasta do projeto (ajuste o caminho caso tenha movido os arquivos):

   ```powershell
   cd "$env:USERPROFILE\Documents\Codex\2026-12-16\co\outputs\roblox-studio-ai-mvp"
   ```

4. Inicialize o Git e crie o primeiro commit:

   ```powershell
   git init
   git add .
   git status
   git commit -m "Cria MVP do assistente Roblox Studio"
   git branch -M main
   ```

5. Na página do repositório recém-criado, copie o endereço HTTPS. Conecte e envie o projeto substituindo `SEU_USUARIO` pelo seu nome de usuário do GitHub:

   ```powershell
   git remote add origin https://github.com/SEU_USUARIO/rblx-ai.git
   git push -u origin main
   ```

6. Se o Git solicitar login, conclua a autenticação pelo navegador. Depois, atualizações futuras podem ser enviadas com:

   ```powershell
   git add .
   git commit -m "Descreva sua alteração"
   git push
   ```

Antes de `git push`, confira `git status` e confirme que `.env` não aparece entre os arquivos preparados. O `.env.example` é seguro para publicar porque não contém sua chave.

## Como funciona

- A interface web roda apenas em `127.0.0.1`.
- O backend inicia `%LOCALAPPDATA%\Roblox\mcp.bat` via `cmd.exe` e usa o transporte MCP `stdio`.
- A chave do modelo é lida no backend e nunca enviada ao navegador.
- Ferramentas de leitura aprovadas na allowlist podem rodar durante a conversa. Outras ferramentas MCP aparecem como uma ação pendente e precisam do clique **Revisar e aplicar**.
- O protótipo envia o conteúdo da conversa e o contexto necessário ao provedor configurado. Consulte os termos e a política de privacidade desse provedor.

## Limites do protótipo

- Uma instância local do Roblox Studio por processo.
- Sem cadastro, banco de dados, histórico persistente ou hospedagem pública.
- A conversa está configurada para provedores que aceitam o formato OpenAI Chat Completions com chamadas de ferramenta.
- Antes de expor para outras pessoas, será necessário criar autenticação, isolamento por usuário, proteção CSRF, limites de uso e um agente local instalado no computador de cada criador. Não exponha a porta do servidor na internet.

## Arquivos

- `server.mjs`: servidor web local, cliente MCP via stdio e integração com o modelo.
- `public/`: interface do chat.
- `.env.example`: configuração de exemplo.
