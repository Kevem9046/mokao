# Especificação Técnica do Projeto: Plataforma de Simulados (Padrão HCIA-Datacom)

## 1. Visão Geral e Objetivo
Desenvolver uma **Single Page Application (SPA)** em **React + Vite** para treinamento de exames de certificação (com foco em **Huawei HCIA-Datacom**). A aplicação deve permitir a importação em lote de questões (tanto via texto já padronizado quanto via conversão automática de texto bruto utilizando a API do Gemini), gerenciamento de banco de questões local (com camada de serviço desacoplada para futura migração ao **Supabase**), execução de simulados customizáveis (por assunto, tipo de questão e quantidade) e análise de desempenho pós-teste por meio de dashboards.

---

## 2. Stack Tecnológica e Dependências
* **Framework Frontend:** React 18+ com Vite (JavaScript/JSX).
* **Estilização:** Tailwind CSS (tema escuro moderno, responsivo e focado em legibilidade).
* **Ícones:** `lucide-react`.
* **Gráficos/Dashboards:** Barras de progresso e cards analíticos estilizados com Tailwind CSS (evitar dependências pesadas desnecessárias).
* **Persistência Inicial:** `localStorage` encapsulado em métodos `async` (simulando chamadas de banco de dados para facilitar substituição futura pelo cliente `@supabase/supabase-js`).
* **Integração de IA:** Fetch direto para a API REST do Google Gemini (`gemini-2.5-flash`) utilizando variável de ambiente `VITE_GEMINI_API_KEY`.

### Comandos de Inicialização Esperados
```bash
npm create vite@latest . -- --template react
npm install lucide-react
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p
```

---

## 3. Arquitetura de Diretórios

```text
/
├── .env.example                  # VITE_GEMINI_API_KEY=sua_chave_aqui
├── index.html
├── package.json
├── tailwind.config.js
└── src/
    ├── main.jsx
    ├── App.jsx                   # Gerenciador de estado global, navegação por abas/etapas e layout
    ├── index.css                 # Diretivas @tailwind
    ├── services/
    │   ├── storageService.js     # CRUD assíncrono no localStorage + Import/Export JSON
    │   └── aiFormatterService.js # Integração com Gemini API para padronizar questões brutas
    ├── utils/
    │   ├── questionParser.js     # Parser via Regex do formato padronizado para objetos JSON
    │   └── quizEngine.js         # Embaralhamento Fisher-Yates, correção rigorosa e cálculo de métricas
    └── components/
        ├── Navbar.jsx            # Navegação entre "Banco de Questões" e "Novo Simulado" + Contador total
        ├── QuestionBank.jsx      # Importador em 2 etapas (IA + Parser), listagem, filtros e backup JSON
        ├── QuizSetup.jsx         # Configuração do simulado (Assuntos, Tipos, Quantidade dinâmica)
        ├── QuizRunner.jsx        # Ambiente de prova (navegação entre questões, cronômetro, marcação)
        └── ResultsDashboard.jsx  # Dashboard pós-prova (Nota 0-1000, gráfico por assunto, revisão de erros)
```

---

## 4. Modelo de Dados (Schema JSON)

Cada questão armazenada no banco deve seguir rigorosamente esta estrutura (compatível com futuras colunas `text`, `jsonb` e `text[]` no PostgreSQL/Supabase):

```json
{
  "id": "string (crypto.randomUUID())",
  "tipo": "UNICA | MULTIPLA | VF",
  "assunto": "string (ex: OSPF, STP, VLAN, BGP, MPLS, WLAN, IPV6, VRP)",
  "enunciado": "string",
  "opcoes": [
    { "letra": "A", "texto": "string" },
    { "letra": "B", "texto": "string" }
  ],
  "corretas": ["A", "B"],
  "createdAt": "ISO-8601 timestamp"
}
```

---

## 5. Formato Padrão de Texto e Regras do Parser (`questionParser.js`)

O sistema deve reconhecer blocos de questões separados por **uma ou mais linhas em branco** antes de uma tag `[TIPO:`.

### Exemplo de Formato Válido:
```text
[TIPO: MULTIPLA] [ASSUNTO: OSPF]
Qual das alternativas abaixo descreve corretamente os estados de vizinhança OSPF?
A) Init, Two-Way, ExStart, Exchange, Loading, Full
B) Down, Attempt, Init, Full
C) Idle, Connect, Active, OpenSent
D) Listening, Learning, Forwarding
RESPOSTA: A, B

[TIPO: VF] [ASSUNTO: STP]
Em uma rede com MSTP configurado, o modo STP-compatible faz com que todas as portas do switch enviem apenas BPDUs no formato STP clássico.
A) Verdadeiro
B) Falso
RESPOSTA: B
```

Quando o gabarito nao estiver disponivel, a linha `RESPOSTA:` pode ser omitida; nesse caso, armazenar `"corretas": []` e permitir preencher o gabarito manualmente no banco.

### Regras de Validação do Parser:
1. **Cabeçalho:** Regex `/\[TIPO:\s*(UNICA|MULTIPLA|VF)\]\s*\[ASSUNTO:\s*([^\]]+)\]/i`. Normalizar `tipo` e `assunto` para `UPPERCASE`.
2. **Enunciado:** Todas as linhas entre o cabeçalho e a primeira alternativa `A)` devem ser unidas formando o enunciado.
3. **Alternativas:** Regex `/^([A-Z])\)\s*(.+)/`. Exigir no mínimo 2 alternativas.
4. **Gabarito opcional:** Se houver linha `RESPOSTA:` (case-insensitive), dividir por vírgula `,`, remover espaços, converter para `UPPERCASE` e validar as alternativas. Se estiver ausente, criar a questão com `corretas: []`; nunca inferir um gabarito que nao esteja na fonte.
5. **Tratamento de Erros:** O parser deve retornar `{ parsed: Array<Question>, errors: Array<string> }`, informando exatamente qual bloco falhou e o motivo sem quebrar a aplicação.

---

## 6. Especificação Detalhada dos Módulos e Funcionalidades

### 6.1. Serviço de Padronização com IA (`aiFormatterService.js`)
* **Endpoint:** `https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent`, enviando a chave no cabeçalho `x-goog-api-key`.
* **System Instruction:** Instruir o modelo a receber qualquer texto desestruturado (colado de PDFs, provas antigas, anotações) e convertê-lo **exclusivamente** para o formato padrão descrito na Seção 5, sem blocos markdown (` ``` `) e sem textos introdutórios.
* **Regras para a IA:**
  * Identificar automaticamente se a questão é `UNICA`, `MULTIPLA` ou `VF`.
  * Inferir o `ASSUNTO` técnico em maiúsculas (ex: `OSPF`, `MSTP`, `VLAN`, `DHCP`, `IPV6`, `BGP`, `MPLS`, `WLAN`, `SEGURANCA`, `GERAL`).
  * Para questões de Verdadeiro ou Falso, padronizar sempre as alternativas como `A) Verdadeiro` e `B) Falso`.
  * Nunca inventar respostas: omitir `RESPOSTA:` quando o gabarito nao constar na fonte.
  * Usar `temperature: 0.1` na requisição para garantir determinismo sintático.

### 6.2. Camada de Armazenamento (`storageService.js`)
Deve expor os seguintes métodos assíncronos (`async`):
* `getQuestions()`: Retorna todas as questões salvas no `localStorage` (chave `hcia_questions_bank_v1`).
* `addQuestions(newQuestions)`: Adiciona um array de novas questões evitando duplicatas exatas de enunciado.
* `updateQuestionAnswer(id, corretas)`: Salva manualmente o gabarito de uma questão pendente.
* `deleteQuestion(id)`: Remove uma questão específica pelo `id`.
* `clearBank()`: Limpa todo o banco mediante confirmação.
* `exportBankJSON()`: Gera o download de um arquivo `.json` com todo o banco atual.
* `importBankJSON(file)`: Lê um arquivo `.json` enviado pelo usuário e mescla ao banco atual.

### 6.3. Tela 1: Banco de Questões e Importação (`QuestionBank.jsx`)
* **Fluxo de Importação em 2 Passos:**
  1. **Área de Texto Bruto + Botão "Converter com IA":** O usuário cola questões em qualquer formato. Ao clicar, exibe estado de carregamento (*loading*) e preenche a segunda caixa de texto com o resultado padronizado pela IA.
  2. **Área de Texto Padronizado (Editável) + Botão "Validar e Salvar no Banco":** Permite que o usuário revise/edite o texto gerado pela IA (ou cole diretamente questões que já estejam no padrão, pulando o Passo 1) e salve no banco. Exibir feedback claro de quantas questões foram salvas ou alertas de erro de sintaxe.
* **Gerenciamento do Banco:**
  * Exibir badges com o total de questões cadastradas e contagem por assunto.
  * Para questões sem gabarito, oferecer seleção manual das alternativas corretas e salvar com estado pendente até esse preenchimento.
  * Permitir importar gabaritos em texto ou PDF, usar IA para associá-los somente a questões existentes sem gabarito, revisar as sugestões e aplicar sem sobrescrever respostas já cadastradas.
  * Lista pesquisável/filtrável das questões salvas com botão para excluir itens individuais e botões de **Exportar Backup (.json)** / **Importar Backup (.json)**.

### 6.4. Tela 2: Configuração do Simulado (`QuizSetup.jsx`)
* **Filtro de Assuntos:** Lista dinâmica gerada a partir dos assuntos existentes no banco (com botões "Selecionar Todos" / "Limpar") + contagem de questões disponíveis ao lado de cada assunto.
* **Filtro de Tipos de Questão:** Checkboxes para `Única Escolha (UNICA)`, `Múltipla Escolha (MULTIPLA)` e `Verdadeiro/Falso (VF)`.
* **Filtro de Gabarito:** Permitir incluir todas as questões, somente questões com resposta ou somente questões sem resposta.
* **Seletor de Quantidade:**
  * Deve calcular em tempo real o `maxAvailable` (total de questões que atendem aos filtros de Assunto + Tipo selecionados).
  * Input numérico e slider sincronizados, limitados de `1` até `maxAvailable`.
  * Botões de atalho rápido (ex: `10`, `20`, `30`, `Máximo`).
* **Opção de Cronômetro:** Toggle para ativar/desativar contagem de tempo (padrão ativo, exibindo tempo decorrido ou regressivo estilo prova de 90 min).
* **Botão "Iniciar Simulado":** Desabilitado se `maxAvailable === 0`. Ao clicar, embaralha o pool filtrado usando o algoritmo **Fisher-Yates**, seleciona as `N` primeiras questões e inicia o `QuizRunner`.

### 6.5. Tela 3: Ambiente de Prova (`QuizRunner.jsx`)
* **Cabeçalho:** Indicador de progresso (`Questão X de N`), badge do `ASSUNTO` e `TIPO`, e cronômetro em tempo real.
* **Área da Questão:**
  * Exibir o enunciado com tipografia clara.
  * Instrução visual explícita: *"Selecione apenas uma alternativa"* (para `UNICA` e `VF`) ou *"Selecione todas as alternativas corretas"* (para `MULTIPLA`).
  * Renderizar alternativas como botões/cards clicáveis inteiros (radio behavior para `UNICA`/`VF`; checkbox behavior para `MULTIPLA`).
* **Navegação:**
  * Mapa de questões (grade numerada permitindo pular para qualquer questão e mostrando visualmente quais já foram respondidas e quais estão em branco).
  * Botões `Anterior`, `Próxima` e `Finalizar Simulado` (com modal de confirmação caso existam questões sem resposta).

### 6.6. Tela 4: Dashboard de Resultados (`ResultsDashboard.jsx`)
* **Regra de Correção (Padrão Huawei):**
  * Questões de `MULTIPLA` escolha são consideradas **corretas (1 ponto)** **somente** se o conjunto de alternativas marcadas pelo usuário for idêntico ao array `corretas` (sem pontuação parcial).
  * Questões sem gabarito permanecem no simulado, sao sinalizadas como pendentes e nao entram no calculo da pontuacao ate que `corretas` seja preenchido.
* **KPIs Principais (Cards no Topo):**
  * **Pontuação Escala Huawei:** Proporcional de `0` a `1000` pontos (`Math.round((acertos / questoesComGabarito) * 1000)`), com badge de status: **APROVADO (>= 600 pts)** em verde, **REPROVADO (< 600 pts)** em vermelho ou **SEM GABARITO** quando todas as questões estiverem pendentes.
  * **Taxa de Acerto:** Percentual (`%`) e fração (`acertos / total`).
  * **Tempo Total:** Tempo gasto na realização do simulado.
* **Gráfico de Desempenho por Assunto:**
  * Breakdown visual (barras horizontais coloridas por faixa de rendimento: `< 60%` vermelho, `60-79%` amarelo, `>= 80%` verde) mostrando acertos/total e percentual em cada assunto avaliado no simulado.
* **Gráfico/Resumo por Tipo de Questão:**
  * Desempenho separado entre `Única Escolha`, `Múltipla Escolha` e `Verdadeiro/Falso`.
* **Revisão Detalhada e Ações Pós-Teste:**
  * Filtro para visualizar **Todas as Questões** ou **Apenas Erradas**.
  * Cada card de revisão deve destacar em verde as alternativas do gabarito oficial e em vermelho eventuais alternativas incorretas marcadas pelo usuário.
  * **Botão "Refazer Questões Erradas":** Inicia imediatamente um novo mini-simulado contendo apenas as questões que o usuário errou neste teste.
  * **Botão "Voltar à Configuração":** Retorna para o `QuizSetup`.

---

## 7. Diretrizes de Implementação para o Agente da IDE
1. Crie todos os arquivos listados na Seção 3 com código completo, funcional e sem *placeholders* (`// TODO`).
2. Garanta que o layout seja limpo, utilizando paleta `slate-950` / `slate-900` para fundos, `indigo-600` para ações primárias e `emerald-500` / `rose-500` para feedback de acerto/erro.
3. Inclua um botão **"Carregar Questões de Exemplo (HCIA-Datacom)"** na tela inicial quando o banco estiver vazio, populando 5 questões reais (misturando OSPF, STP, VLAN e V/F) para que o usuário possa testar o fluxo completo imediatamente antes mesmo de configurar a chave da API do Gemini.
4. Trate erros de rede ou ausência de `VITE_GEMINI_API_KEY` de forma amigável na interface, instruindo o usuário a criar o arquivo `.env` na raiz do projeto.