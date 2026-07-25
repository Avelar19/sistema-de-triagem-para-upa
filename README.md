# Sistema de Triagem para UPA

Aplicação de terminal em TypeScript que simula cadastro, classificação de risco,
fila de atendimento, histórico de prioridades, consultas, estatísticas e comunicação
com uma API externa representada por JSON.

> **Aviso importante:** este projeto é uma simulação acadêmica. A classificação é
> fictícia, não implementa protocolo médico oficial e não deve orientar decisões de
> saúde. Em uma emergência real, procure um serviço de saúde.

## Objetivo

Demonstrar, em um projeto integrado, conceitos introdutórios e intermediários de
TypeScript: módulos, interfaces, unions, funções, imutabilidade, Utility Types,
expressões regulares, Promises, JSON, testes nativos e pattern matching.

## Tecnologias

- Node.js 20 ou superior;
- TypeScript em modo estrito;
- npm;
- `tsx` para desenvolvimento e execução dos testes;
- `node:test` e `node:assert/strict`;
- `ts-pattern` para pattern matching exaustivo;
- `node:readline/promises` para o menu.

Não há interface gráfica, servidor web, banco de dados ou framework de testes. Os
dados da sessão ficam somente em memória.

## Estrutura

```text
.
├── data/
│   └── patients.json
├── src/
│   ├── api/patient-api.ts
│   ├── constants/priorities.ts
│   ├── models/patient.ts
│   ├── services/
│   │   ├── classification-service.ts
│   │   ├── patient-service.ts
│   │   ├── priority-history-service.ts
│   │   ├── queue-service.ts
│   │   └── statistics-service.ts
│   ├── utils/
│   │   ├── date-utils.ts
│   │   ├── input.ts
│   │   └── validators.ts
│   ├── index.ts
│   └── menu.ts
├── tests/
├── package.json
└── tsconfig.json
```

## Instalação e execução

Pré-requisitos: Node.js 20+ e npm.

```bash
npm install
npm run dev
```

O comando de desenvolvimento abre o menu interativo. Para verificar tipos, testar,
compilar e executar a versão compilada:

```bash
npm run check
npm test
npm run build
npm start
```

O build é gravado em `dist/`. Para encerrar o menu, escolha `0`.

## Exemplo de uso

1. Escolha `14` para carregar os oito pacientes fictícios de `data/patients.json`.
2. Escolha `8` para visualizar a fila ordenada.
3. Escolha `9` para iniciar o atendimento do primeiro paciente.
4. Use `10` e informe o ID para finalizar o atendimento.
5. Use `13` para conferir o relatório atualizado.
6. Use `15` para simular o envio assíncrono desse relatório.

Também é possível começar sem dados, cadastrar um paciente na opção `1` e informar
os sintomas separados por vírgula. O sistema sugere uma classificação simulada e
permite selecionar explicitamente uma prioridade válida.

## Regras da fila

A fila contém somente pacientes com status `WAITING`. A ordenação considera:

1. maior nível de prioridade: vermelho, laranja, amarelo, verde e azul;
2. em prioridades iguais, a data de chegada mais antiga;
3. em prioridade e data de chegada iguais, a ordem de entrada na fila é
   preservada (`Array.prototype.sort` é estável a partir do ES2019, então o
   comparador retorna `0` e a ordem original de `queueIds` é mantida);
4. pacientes chamados, atendidos ou cancelados são removidos da fila ativa.

As listas retornadas são novas listas. As atualizações de pacientes usam spread e
não alteram diretamente o objeto recebido. Uma mudança de prioridade reorganiza a
fila na leitura seguinte e exige uma justificativa, registrada no histórico.

Somente pacientes com status `WAITING` podem ter a prioridade alterada
(`QueueService.changePriority`). Pacientes `IN_ATTENDANCE`, `ATTENDED` ou
`CANCELLED` mantêm a prioridade com que chegaram a esse estado: a tentativa
lança erro e não altera o paciente, a fila ou o histórico. Veja a seção R03
para o detalhamento completo da regra.

## Classificação simulada

A função `classifyRisk` procura termos gerais em grupos fictícios. Exemplos:

| Nível    | Exemplos acadêmicos                             | Tempo máximo representado |
| -------- | ----------------------------------------------- | ------------------------: |
| Vermelho | inconsciente, sem respirar, sangramento intenso |                  imediato |
| Laranja  | falta de ar intensa, confusão, dor muito forte  |                    10 min |
| Amarelo  | febre alta, dor moderada, vômitos persistentes  |                    60 min |
| Verde    | febre baixa, dor leve, tosse                    |                   120 min |
| Azul     | renovação de receita, curativo simples          |                   240 min |

Quando há termos de níveis diferentes, prevalece o de maior prioridade. O exemplo
também eleva certos níveis em idades extremas, apenas para demonstrar condicionais;
essa regra não tem validade clínica.

## Requisitos implementados

| Requisito | Implementação                                                                                                 | Arquivos principais                                                      |
| --------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| R01       | Cadastro, busca, atualização, status, atendimento e cancelamento                                              | `patient-service.ts`, `validators.ts`                                    |
| R02       | Funções pequenas, módulos, parâmetros obrigatórios/opcionais/padrão, arrow functions, named e default export  | `src/services`, `src/utils`, `menu.ts`                                   |
| R03       | Classificação, fila ordenada, chamada, finalização e alteração de prioridade restrita por status              | `classification-service.ts`, `queue-service.ts`                          |
| R04       | Filtros, buscas e relatório com `map`, `filter`, `find`, `some`, `reduce` e `join`                            | `statistics-service.ts`, `patient-service.ts`                            |
| R05       | Interfaces, unions, readonly, arrays tipados, atualizações imutáveis e `status` como única fonte de verdade   | `patient.ts`, `priorities.ts`, serviços                                  |
| R06       | Leitura com `JSON.parse`, envio com `JSON.stringify`, validação estrita de dados externos, importação atômica | `patient-api.ts`, `patient-service.ts`, `validators.ts`, `patients.json` |
| R07       | Testes nativos independentes do terminal, cobrindo casos válidos e inválidos                                  | `tests/*.test.ts`                                                        |
| RA01      | Regex de nome, CPF, telefone e e-mail; dígitos do CPF                                                         | `validators.ts`, `validators.test.ts`                                    |
| RA02      | Utility Types aplicados à entrada, atualização, resumo, estatística e visão somente leitura                   | `patient.ts` e serviços                                                  |
| RA03      | Pattern matching exaustivo de mensagens de status                                                             | `classification-service.ts`                                              |

## R02 — Funções, módulos e exports

- **Parâmetro obrigatório:** `PatientService.create(input, arrivalDate = new Date())`
  exige `input`; `QueueService.changePriority(patientId, newPriority, reason)`
  exige os três argumentos.
- **Parâmetro opcional real (`?`):** `PatientService.listPatients(priority?: Priority)`
  (`src/services/patient-service.ts`). Quando omitido, retorna todos os
  pacientes; quando informado, filtra pela prioridade. Substituiu o antigo
  `listByPriority`, que duplicava a mesma lógica de `StatisticsService`.
  **Uso produtivo:** a opção `2` do menu (`listPatients` em `src/menu.ts`)
  pergunta uma prioridade opcional; Enter em branco chama
  `service.listPatients()` (lista todos, comportamento preservado), uma
  prioridade válida chama `service.listPatients(priority)` (filtra), e uma
  prioridade inválida lança um erro tratado pelo laço principal do menu, sem
  encerrar a aplicação. O menu não duplica a lógica de `filter`, apenas
  delega para o serviço. Testado em `tests/patient-service.test.ts`
  ("listPatients sem prioridade retorna todos e com prioridade filtra"); o
  menu em si não é testado diretamente (readline tornaria a suíte frágil),
  mas o uso produtivo é conferível por inspeção de `src/menu.ts`.
- **Parâmetro com valor padrão:** `formatDate(date, locale = "pt-BR")`
  (`date-utils.ts`) e `delayMilliseconds = 50` em `loadPatientsFromApi`/
  `sendReportToApi` (`patient-api.ts`).
- **Arrow function:** `validateName`, `validatePhone`, `validateEmail`,
  `validateAge`, `compareDates`, `cloneChange` são todas arrow functions
  exportadas como `const`.
- **Named export:** `PatientService`, `QueueService`, `PriorityHistoryService`,
  `StatisticsService` e as funções de `validators.ts`/`date-utils.ts` são
  exportadas de forma nomeada e usadas assim em `menu.ts`.
- **Default export:** `menu.ts` exporta `runMenu` (`export default async
function runMenu()`) como o único export relevante do módulo — é o ponto de
  entrada da aplicação, importado em `index.ts` com `import runMenu from
"./menu.js"`. Antes, `PatientService` tinha named e default export ao mesmo
  tempo, mas o default nunca era usado em produção (só em teste); a decisão
  foi concentrar o default export em `menu.ts`, onde ele reflete um uso real.

## R03 — Fila e prioridade

- **Estados que permitem alteração de prioridade:** apenas `WAITING`, testado
  em "altera prioridade, reorganiza e registra histórico".
- **Estados que bloqueiam a alteração:** `IN_ATTENDANCE`, `ATTENDED` e
  `CANCELLED` — `QueueService.changePriority` lança erro antes de tocar no
  paciente, na fila ou no histórico (`src/services/queue-service.ts`). Os
  três estados têm teste dedicado em `tests/queue-service.test.ts`
  ("impede alteração de prioridade de paciente em atendimento/já
  atendido/cancelado e preserva paciente, fila e histórico"), cada um
  preparando o paciente pelo fluxo real (`startNext`/`finish`/`cancel`) e
  comparando explicitamente prioridade, status, fila (`queue.list()`) e
  histórico (`history.listByPatient(...)`) antes e depois da tentativa —
  não apenas que uma exceção foi lançada.
- **Regra de ordenação:** maior nível de prioridade primeiro
  (`PRIORITIES[...].level`, `src/constants/priorities.ts`).
- **Regra de desempate:** data de chegada mais antiga; se também empatar,
  mantém a ordem de entrada na fila (sort estável), testado em "mantém a
  ordem de chegada na fila quando prioridade e data de chegada são iguais".
- **Fila vazia:** `getNext()`/`startNext()` retornam `undefined` sem lançar
  erro; testado em `tests/queue-service.test.ts`.
- **Duplicidade:** `QueueService.add` ignora silenciosamente uma segunda
  tentativa de colocar o mesmo paciente na fila (`!this.queueIds.some(...)`),
  já que reinserir não muda a posição; testado explicitamente.

## R05 — Tipagem e `status` como fonte única de verdade

- `Patient` não possui mais o campo booleano `attended`. `PatientStatus`
  (`WAITING | IN_ATTENDANCE | ATTENDED | CANCELLED`) é a única fonte de
  verdade sobre o atendimento; quando necessário, deriva-se com
  `patient.status === "ATTENDED"` (usado, por exemplo, em
  `PatientService.markAsAttended`/`updateStatus`).
- Estados contraditórios como `{ status: "ATTENDED", attended: false }` se
  tornaram estruturalmente impossíveis no modelo interno (impossible states
  are unrepresentable). Veja a decisão completa na seção R06 sobre como o
  campo legado `attended`, vindo de sistemas externos, ainda é validado antes
  de ser descartado.
- Interfaces: `Patient`, `PriorityChange`, `AttendanceReport`, `ApiResponse`.
- Unions: `Priority`, `PatientStatus`.
- `readonly`/`Readonly<T>`: `Patient.id` e `PriorityChange.id` são
  `readonly`; `ReadonlyPatient = Readonly<Patient>` é usado como tipo de
  parâmetro em todos os métodos de `StatisticsService`, que só leem dados e
  nunca deveriam mutá-los.
- Destructuring e spread: `menu.ts` (`const { id, name, age, ... } = patient`),
  atualizações imutáveis em `PatientService` (`{ ...current, ...changes }`).

## R06 — JSON e validação de dados externos

- **`JSON.parse`:** `loadPatientsFromApi` (`patient-api.ts`) lê
  `data/patients.json` e converte o texto em `unknown` antes de validar.
- **`JSON.stringify`:** isolado na função pura `serializeReport(report)`
  (`patient-api.ts`), usada por `sendReportToApi` antes de simular o envio
  assíncrono. Separar a serialização em função própria permite testá-la
  diretamente — o teste reconstrói o relatório com `JSON.parse(payload)` e
  compara os campos com o original, em vez de inferir a serialização apenas
  pelo tamanho da mensagem de resposta. A resposta de `sendReportToApi`
  também informa o tamanho em bytes do payload real (`serializeReport(report).length`),
  testado em "envia relatório de forma assíncrona usando o payload
  serializado real".
- **Validação de dados externos:** `convertExternalPatient` (`patient-api.ts`)
  trata cada registro do JSON como `unknown` e só o converte para `Patient`
  depois de validar individualmente id, nome, idade, CPF, sintomas, data de
  chegada, prioridade, status, telefone e e-mail, usando type guards de
  `validators.ts` (`isNonEmptyString`, `isSymptomList`, `isParsableDate`,
  `isPatientStatus`, `isPriority`) em vez de `as Patient`/`as Priority`/
  `as PatientStatus`. Um campo legado opcional `attended`, se presente, é
  validado contra `status` (`isConsistentAttendedFlag`) e descartado — não
  compõe mais o `Patient` interno. Testes cobrem, individualmente, nome,
  idade, CPF, telefone, e-mail, sintomas, data, prioridade e status
  inválidos, campo obrigatório ausente e tipo incorreto em cada campo
  obrigatório (`id`, `name`, `age`, `symptoms`, `arrivalDate`, `priority`,
  `status`).
- **Validação semântica centralizada:** `validators.ts` expõe
  `isValidPatient` (type guard) e `assertValidPatient` (função de asserção
  que reutiliza `isValidPatient`, `asserts value is Patient`) como única
  fonte de regras de validação de um `Patient` já convertido. Tanto
  `convertExternalPatient` (API simulada) quanto `PatientService.addMany`
  reutilizam essa mesma regra — não existem validações de paciente
  conflitantes em lugares diferentes.
- **Unicidade e atomicidade da importação em lote:**
  `PatientService.addMany` primeiro valida semanticamente cada paciente do
  lote com `assertValidPatient` (protegendo o serviço mesmo que um
  consumidor JavaScript, ou uma tipagem contornada em tempo de execução,
  entregue um objeto inválido), depois verifica IDs e CPFs duplicados dentro
  do próprio lote, e por fim IDs/CPFs já existentes no sistema. Somente após
  todas as validações passarem o lote inteiro é incorporado. Se qualquer
  verificação falhar, nenhum paciente do lote é adicionado — a operação é
  atômica, sem importação parcial silenciosa (comportamento anterior, que
  apenas filtrava IDs repetidos calados). Testado com 13 subcasos de
  invalidez semântica chamando `addMany()` diretamente (não apenas pela API
  simulada), incluindo um lote com um paciente válido seguido de um
  inválido.

## R07 — Testes automatizados

- 86 testes distribuídos em 6 arquivos `*.test.ts`, além de 1 arquivo
  auxiliar `test-utils.ts` (fixtures compartilhadas, sem casos de teste).
  Usam somente `node:test` e `node:assert/strict`, sem dependência de ordem
  de execução ou estado compartilhado (cada teste cria seus próprios
  serviços/fixtures); subcasos relacionados usam `t.test(...)` (subtestes
  nativos do `node:test`) para manter rastreabilidade individual sem inflar
  o número de arquivos.
- Arquivos: `patient-service.test.ts`, `queue-service.test.ts`,
  `patient-api.test.ts`, `classification-service.test.ts`,
  `statistics-service.test.ts`, `validators.test.ts`.
- Grupos cobertos: cadastro, atualização e importação em lote semântica e
  atômica (`patient-service.test.ts`); fila, histórico e bloqueio de
  alteração de prioridade por status (`queue-service.test.ts`);
  classificação de risco e pattern matching exaustivo
  (`classification-service.test.ts`); estatísticas
  (`statistics-service.test.ts`); API simulada, validação de dados externos
  e serialização JSON (`patient-api.test.ts`); expressões regulares
  (`validators.test.ts`).
- Casos negativos cobertos: paciente inexistente (consulta e atualização),
  CPF duplicado no cadastro e na importação, CPF/ID duplicados dentro do
  próprio lote, ID/CPF já existentes no sistema, paciente semanticamente
  inválido entregue diretamente a `addMany()` (ID vazio/em branco, nome,
  idade, CPF, telefone, e-mail, sintomas, prioridade e status inválidos em
  tempo de execução, data inválida, tipo incorreto, lote misto
  válido+inválido), fila vazia, paciente duplicado na fila, alteração de
  prioridade de paciente inexistente/em atendimento/atendido/cancelado sem
  justificativa (com paciente, fila e histórico comparados antes e depois),
  registro externo com ID vazio, nome/idade/CPF/telefone/e-mail inválidos,
  campo obrigatório ausente, tipo incorreto em cada campo obrigatório,
  sintomas em branco, prioridade/status desconhecidos, data inválida, e
  combinação contraditória `status`/`attended`.
- Operações assíncronas: `loadPatientsFromApi` e `sendReportToApi`, incluindo
  sucesso, arquivo malformado, relatório inconsistente e verificação do
  payload real de `serializeReport` (não apenas seu tamanho em bytes).

## RA01 — Expressões regulares

- Nome: `/^[\p{L}](?:[\p{L}\s.'-]*[\p{L}.])?$/u`. Aceita letras Unicode,
  espaços, apóstrofo, ponto e hífen; exige pelo menos dois caracteres após `trim`.
- CPF: `/^(?:\d{3}\.\d{3}\.\d{3}-\d{2}|\d{11})$/`. Aceita exatamente o
  formato pontuado ou onze algarismos.
- Telefone: `/^(?:\+55\s?)?(?:\(?\d{2}\)?\s?)?9?\d{4}[-\s]?\d{4}$/`.
  Aceita código do país opcional, DDD opcional, nono dígito e separadores usuais.
- E-mail: `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`. Verifica a estrutura prática mínima:
  texto, `@`, domínio e sufixo, sem espaços.

Regex verifica somente o formato do CPF. Ela não identifica sequências repetidas
nem confirma os dígitos verificadores. Por isso `validateCpf` normaliza os números,
rejeita sequências e executa os dois cálculos de módulo 11. Ainda assim, um CPF
matematicamente válido não prova identidade, existência ou titularidade.

## RA02 — Utility Types

- `CreatePatientInput` usa `Omit<Patient, ...>`: quem cadastra não fornece ID, data
  de chegada ou status; esses campos são responsabilidade do serviço.
- `UpdatePatientInput` combina `Partial` e `Pick`: somente nome, contato e sintomas
  podem ser atualizados pela operação genérica, e todos são opcionais.
- `PatientSummary` usa `Pick`: relatórios expõem apenas ID, nome, prioridade e status
  quando não precisam do registro completo.
- `ReadonlyPatient` usa `Readonly`: usado como tipo de parâmetro em todos os
  métodos de `StatisticsService` (`countByPriority`, `averageAge`,
  `hasRedPriority`, `hasWaitingPatients`, `findLongestWaiting`,
  `describeQueue`, `generateReport`, `listByPriority`), já que esse serviço só
  lê pacientes e nunca deveria alterá-los — o compilador impede qualquer
  atribuição acidental a um campo desses parâmetros.
- `PriorityStatistics` usa `Record<Priority, number>`: o compilador exige uma
  contagem para cada uma das cinco prioridades.

## RA03 — `ts-pattern`

`getStatusMessage` usa `match(...).with(...).exhaustive()` para converter cada
estado do paciente em uma mensagem em português. O uso é relevante porque toda a
interface de terminal depende dessas mensagens, e `exhaustive` faz o TypeScript
apontar um erro caso um novo status seja criado sem tratamento correspondente.

## Decisões técnicas

- `PatientService` é a fonte de dados em memória e devolve cópias defensivas.
- `QueueService` guarda somente IDs, evitando versões divergentes do paciente.
- A fila é ordenada sob demanda; assim qualquer mudança de prioridade tem efeito
  automático sem mutar a lista original com `sort`.
- O histórico possui serviço próprio e registra datas e identificadores únicos.
- A API simulada recebe caminho e atraso opcionais, facilitando testes rápidos de
  sucesso, arquivo malformado e registro inválido.
- O menu apenas coordena entrada e saída. Regras de negócio não dependem do terminal.
- O TypeScript habilita `strict`, `noImplicitAny`, `noUncheckedIndexedAccess` e
  `exactOptionalPropertyTypes`.
- **`status` como fonte única de verdade:** o campo `attended` foi removido do
  modelo interno `Patient` (era possível representar o estado contraditório
  `{ status: "ATTENDED", attended: false }`). `data/patients.json` mantém o
  campo `attended` porque representa o formato _externo_, legado, dessa
  "API"; `convertExternalPatient` (`patient-api.ts`) valida que, se presente,
  ele é consistente com `status` antes de descartá-lo — o `Patient` interno
  nunca chega a carregar essa informação duplicada. Isso preserva
  compatibilidade com o arquivo de dados existente sem reintroduzir a
  possibilidade de estados contraditórios no domínio.
- **Importação em lote atômica:** `PatientService.addMany` só incorpora
  pacientes ao sistema depois de validar semanticamente cada paciente
  (`assertValidPatient`) e a unicidade de ID e CPF de todo o lote (contra o
  lote e contra os já cadastrados). Qualquer violação rejeita o lote
  inteiro, sem importação parcial silenciosa.
- **Alteração de prioridade restrita:** `QueueService.changePriority` só
  permite reclassificar pacientes `WAITING`, para impedir que um atendimento
  já iniciado, concluído ou cancelado seja alterado retroativamente.
- **Exports:** `PatientService`/`QueueService`/etc. usam named export
  (usados assim em `menu.ts`); `menu.ts` usa default export para `runMenu`,
  seu único export relevante e o ponto de entrada da aplicação.

## Resultados esperados

`npm run check` e `npm run build` devem terminar sem erros. `npm test` executa
86 testes de cadastro, validação, importação em lote semântica e atômica,
fila, histórico, estatísticas, API simulada (incluindo validação de dados
externos e serialização JSON observável) e pattern matching — todos devem
passar. Depois de carregar o JSON, o relatório apresenta oito pacientes
distribuídos entre os estados e prioridades existentes.

## Limitações

- Tudo que foi alterado é perdido ao encerrar a aplicação.
- A simulação de API usa arquivo local e atraso artificial; não há rede.
- Não há autenticação, concorrência, auditoria persistente ou integração hospitalar.
- As expressões de sintomas são simples buscas textuais e não aceitam contexto
  clínico, intensidade real ou negação.
- O validador de e-mail é intencionalmente prático, não uma implementação completa
  de todos os formatos permitidos pelos RFCs.
- `data/patients.json` ainda inclui o campo legado `attended` (consistente com
  `status` em todos os registros) para demonstrar a validação de dados
  externos; ele é ignorado após a conversão, não existindo no `Patient`
  interno.

## Melhorias futuras

- persistência local opcional e migrações;
- relógio injetável para testes de tempo máximo de espera;
- paginação e busca textual no menu;
- importação/exportação de relatórios;
- internacionalização das mensagens;
- acessibilidade e uma interface gráfica separada, preservando os serviços atuais.

## Desenvolvido com Auxílio de IA
