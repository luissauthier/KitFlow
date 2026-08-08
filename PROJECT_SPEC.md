Quero que você atue como arquiteto de software, desenvolvedor full-stack sênior e product designer.

Vamos criar um sistema chamado provisoriamente de "UniformFlow" (nome pode ficar fácil de alterar depois).

O sistema será usado por mim para gerenciar um serviço de design, personalização e graduação de uniformes esportivos para malharias.

CONTEXTO DO NEGÓCIO

Eu presto serviço para malharias que produzem uniformes de futebol por sublimação.

Meu fluxo normalmente é:

1. A malharia recebe o pedido de um time.
2. Ela me envia as informações.
3. Eu classifico o pedido conforme o tipo de trabalho:
   - somente criação da arte;
   - arte pronta + personalização e graduação;
   - adaptação de arte existente;
   - criação completa;
   - reposição de jogadores em modelo já preparado.
4. Trabalho a arte no CorelDRAW.
5. Uso uma ferramenta chamada Moldes Master para:
   - atribuir os moldes fornecidos pela malharia;
   - trabalhar com uma arte mestre;
   - replicar a arte automaticamente nos diferentes tamanhos;
   - importar nomes, números e tamanhos;
   - distribuir os jogadores pelos moldes;
   - organizar os arquivos para produção.
6. Entrego os arquivos finais para a malharia.
7. Preciso controlar valor, status, pagamento, histórico e arquivos.

A intenção é começar usando o sistema para uma única malharia, mas ele PRECISA ser projetado desde o início para atender várias malharias.

ARQUITETURA

Criar como SPA usando:

- React
- Vite
- TypeScript
- React Router
- Tailwind CSS
- Lucide Icons
- IndexedDB para persistência local, preferencialmente usando Dexie.js
- Recharts para gráficos
- PapaParse para importação/exportação CSV
- date-fns para datas

Evitar dependências desnecessárias.

O sistema deve funcionar:

1. localmente com npm run dev;
2. em build estático;
3. no GitHub Pages.

Preparar corretamente o Vite para funcionar em subdiretório do GitHub Pages.

Criar workflow do GitHub Actions para deploy automático no GitHub Pages quando houver push na branch main.

IMPORTANTE

Neste primeiro momento NÃO utilizar backend.

Tudo deve funcionar localmente no navegador.

Usar IndexedDB para:

- clientes;
- pedidos;
- jogadores;
- configurações;
- histórico;
- arquivos;
- imagens;
- dados financeiros.

Criar recurso de EXPORTAR BACKUP COMPLETO para JSON.

Criar recurso de IMPORTAR BACKUP JSON.

Isso é essencial porque os dados inicialmente estarão apenas no navegador.

A arquitetura deve ser criada pensando em futura migração para Supabase.

Criar abstração de repository/service para que IndexedDB possa futuramente ser substituído por Supabase sem reescrever toda a aplicação.

IDENTIDADE VISUAL

Quero uma interface profissional, moderna, limpa e B2B.

Referências:

- Linear
- Stripe Dashboard
- Notion
- sistemas SaaS modernos

Não quero aparência de sistema antigo ou ERP genérico.

Layout:

sidebar fixa no desktop com:
- Dashboard
- Pedidos
- Novo pedido
- Malharias
- Times
- Financeiro
- Serviços e preços
- Arquivos
- Configurações

No mobile utilizar menu responsivo.

Utilizar:
- cards;
- badges;
- tabelas modernas;
- filtros;
- modais;
- drawers;
- tooltips;
- empty states;
- skeleton loading onde fizer sentido.

Modo claro inicialmente.

Deixar arquitetura preparada para dark mode posteriormente.

ENTIDADES PRINCIPAIS

1. MALHARIA / CLIENTE

Campos:

id
nome
nomeFantasia
responsavel
telefone
whatsapp
email
cidade
estado
observacoes
ativo
dataCadastro

Permitir tabela de preços específica para determinada malharia.

Caso não exista tabela personalizada, utilizar tabela padrão do sistema.

Exemplo:

Malharia A utiliza preço padrão.

Malharia B possui:
arte pronta até 10 = R$ 70
adaptação até 10 = R$ 115

Isso deve ser possível.

2. TIMES

Cadastrar times vinculados às malharias.

Campos:

id
malhariaId
nome
cidade
responsavel
telefone
observacoes
dataCadastro

Um time pode ter vários pedidos ao longo do tempo.

Mostrar histórico completo do time.

Exemplo:

Atlético FC

Uniforme Azul 2026
Uniforme Preto 2027
Reposição Uniforme Azul
etc.

3. PEDIDOS

Cada pedido precisa ter:

id
codigoPedido automático
malhariaId
timeId
nomeProjeto
descricao
dataPedido
prazo
quantidade
tipoServico
status
prioridade
valorCalculado
desconto
acrescimos
valorFinal
valorPago
situacaoPagamento
dataPagamento
tempoEstimado
tempoGasto
observacoes
dataCriacao
dataAtualizacao

Gerar código automático:

PED-0001
PED-0002
PED-0003

TIPOS DE SERVIÇO PADRÃO

Criar inicialmente os seguintes:

1. SOMENTE ARTE

Preço padrão:
R$ 80

Descrição:
Criação da arte do uniforme sem graduação e sem personalização individual.

Inclui:
- criação visual;
- frente;
- costas;
- mangas;
- aplicação de escudos e patrocinadores fornecidos;
- até 3 propostas/grandes ajustes.

Não inclui:
- nomes individuais;
- números individuais;
- graduação;
- organização das peças individuais.

2. ARTE PRONTA + PERSONALIZAÇÃO E GRADUAÇÃO

Até 10 uniformes:
R$ 80

De 11 a 20:
R$ 110

Acima de 20:
R$ 110 + R$ 4 por peça acima de 20.

Exemplo:

25 peças:
110 + (5 × 4)
= R$ 130.

Inclui:
- nomes;
- números;
- escudos;
- patrocinadores;
- graduação;
- separação por tamanho;
- arquivos prontos para produção.

Também permite pequenos ajustes gratuitamente, como:
- mudança simples de cor;
- correção de posição;
- pequenos ajustes técnicos.

3. ADAPTAÇÃO DE ARTE EXISTENTE

Até 10 uniformes:
R$ 125

De 11 a 20:
R$ 150

Acima de 20:
R$ 150 + R$ 4 por peça acima de 20.

Inclui:
- trabalhar sobre uma arte-base aproveitável;
- trocar cores;
- alterar linhas;
- alterar formas;
- modificar grafismos;
- inserir elementos;
- trocar escudo;
- trocar patrocinadores;
- nomes;
- números;
- graduação;
- arquivos finais.

Não inclui uma criação totalmente do zero.

4. CRIAÇÃO COMPLETA

Até 10 uniformes:
R$ 140

De 11 a 20:
R$ 160

Acima de 20:
R$ 160 + R$ 4 por peça acima de 20.

Inclui tudo:

- criação da arte do zero;
- frente;
- costas;
- mangas;
- cores;
- linhas;
- formas;
- grafismos;
- escudos;
- patrocinadores;
- nomes;
- números;
- graduação;
- organização;
- arquivos finais;
- até 3 grandes alterações.

5. REPOSIÇÃO

Quando um uniforme já foi produzido e depois aparecem novos jogadores.

Até 5 peças:
R$ 25

Acima de 5:
R$ 25 + R$ 4 por peça adicional.

Exemplo:

8 peças:
25 + (3 × 4)
= R$ 37.

IMPORTANTE

NENHUM DESSES VALORES DEVE FICAR HARDCODED.

Criar uma tela de ADMIN / SERVIÇOS E PREÇOS.

Eu devo conseguir alterar:

- valor base;
- faixas;
- quantidade limite;
- valor adicional;
- descrição;
- itens incluídos;
- quantidade de revisões;
- nome do serviço;
- ativo/inativo.

O sistema deve usar automaticamente os valores configurados.

CALCULADORA DE PREÇO

Ao criar pedido:

selecionar tipo de serviço.

Informar quantidade.

Sistema calcula automaticamente.

Mostrar cálculo visual.

Exemplo:

Adaptação
27 uniformes

Base até 20:
R$ 150

7 adicionais:
7 × R$ 4 = R$ 28

TOTAL:
R$ 178.

Permitir:

desconto em R$
desconto em %
acréscimo
serviço extra
ajuste manual do valor.

Quando existir alteração manual do valor exigir campo:

"Motivo do ajuste".

LISTA DE JOGADORES / PEÇAS

Cada pedido deve possuir uma lista de peças.

Campos:

id
pedidoId
nome
numero
tamanho
quantidade
observacao

IMPORTANTE:

Nome é opcional.
Número é opcional.
Tamanho é obrigatório.

Pode existir:

Nome: João
Número: 10
Tamanho: M

ou:

Nome: vazio
Número: vazio
Tamanho: G

Permitir tamanhos personalizados.

Inicialmente criar:

PP
P
M
G
GG
XG
XGG

Mas permitir cadastro de outros tamanhos.

A lista deve permitir:

- adicionar linha;
- duplicar linha;
- excluir;
- editar inline;
- ordenar;
- filtrar por tamanho.

Mostrar resumo automático:

PP: 1
P: 3
M: 8
G: 7
GG: 2

Total:
21 peças.

Quantidade do pedido deve ser automaticamente comparada à soma da lista.

Se divergirem mostrar alerta.

IMPORTAÇÃO CSV

Permitir importar lista de jogadores via CSV.

Criar tela/modal para mapear colunas.

Exemplo de CSV:

nome,numero,tamanho

João,10,M
Pedro,7,G
Carlos,23,P

Nome e número podem estar vazios.

EXPORTAÇÃO CSV

Criar botão:

"Exportar para Moldes Master"

Gerar CSV UTF-8.

Formato padrão:

nome,numero,tamanho

Também permitir exportação de CSV completo contendo:

pedido
time
nome
numero
tamanho

O formato para Moldes Master deve ser configurável nas configurações futuramente.

STATUS DOS PEDIDOS

Criar statuses:

Novo
Aguardando arquivos
Em criação
Em adaptação
Aguardando aprovação
Ajustes solicitados
Personalização
Graduação
Pronto para produção
Entregue
Cancelado

Exibir badges com cores.

Criar visualização:

LISTA

e

KANBAN.

Kanban com drag and drop entre statuses.

Registrar automaticamente no histórico quando o status mudar.

HISTÓRICO DO PEDIDO

Registrar timeline.

Exemplo:

07/08 09:30
Pedido criado.

07/08 10:14
Arte-base recebida.

07/08 15:20
Status alterado:
Em criação → Aguardando aprovação.

08/08
Cliente solicitou ajuste de cor.

Criar também comentários manuais.

CONTROLE DE REVISÕES

Campo:

revisoesIncluidas
revisoesUtilizadas

Exemplo:

2 / 3 utilizadas.

Criar botão:

"Registrar revisão".

Quando atingir o limite:

mostrar alerta amarelo.

Quando ultrapassar:

mostrar alerta vermelho:

"Revisões incluídas excedidas. Considere cobrança adicional."

Não adicionar cobrança automaticamente.

ARQUIVOS DO PEDIDO

Permitir anexar arquivos ao pedido.

Categorias:

Referência
Arte-base
Escudo
Patrocinador
Planilha
Arte para aprovação
Arte final
Modelo final
Outros

Como inicialmente será IndexedDB:

armazenar arquivos como Blob.

Permitir:

upload
download
visualização de imagens
exclusão
renomear
categoria
data upload
observação.

IMPORTANTE:

Criar especialmente o campo:

"MODELO FINAL"

Depois que o pedido estiver finalizado quero poder subir:

JPG
PNG
WEBP
PDF

para guardar visualmente como ficou aquele uniforme.

Na página do time mostrar uma galeria dos modelos anteriores.

Isso será útil futuramente para:

- reposições;
- referências;
- reaproveitamento de arte;
- histórico.

PEDIDO DERIVADO / REAPROVEITAMENTO

Criar recurso:

"Novo pedido a partir deste".

Exemplo:

Atlético FC - Uniforme Azul 2026.

Selecionar:

"Duplicar para novo pedido".

Copiar:

- time;
- modelo;
- referências;
- configurações;
- tamanhos se desejado.

Não copiar automaticamente jogadores.

Isso será muito útil para adaptações e novas temporadas.

REPOSIÇÃO

Na página de um pedido finalizado criar:

"Nova reposição".

Criar automaticamente novo pedido:

Tipo:
Reposição.

Referenciar:

pedidoOriginalId.

Mostrar:

"Reposição do pedido PED-0027".

Permitir adicionar os novos jogadores.

DASHBOARD

Criar dashboard moderno.

Cards:

Pedidos em andamento
Aguardando aprovação
Prontos
Pedidos no mês
Receita no mês
Receita pendente
Tempo trabalhado
Ticket médio

Seções:

Pedidos recentes
Pedidos próximos do prazo
Pedidos aguardando aprovação
Pagamentos pendentes

Gráficos:

Receita por mês
Pedidos por mês
Distribuição por tipo de serviço

Exemplo:

Arte pronta 40%
Adaptação 35%
Criação completa 20%
Reposição 5%.

MALHARIAS

Tela de listagem.

Mostrar:

nome
pedidos ativos
pedidos totais
faturamento
ticket médio
último pedido.

Página individual da malharia:

dados
pedidos
times
financeiro
tabela de preços personalizada
tempo médio por pedido
receita/hora
histórico.

TIMES

Listagem.

Página individual:

nome
malharia
pedidos
modelos anteriores
galeria de uniformes
último pedido
reposições.

FINANCEIRO

Não precisa ser contabilidade completa.

Controlar:

valor pedido
valor pago
saldo
status

Status:

Pendente
Parcial
Pago
Cancelado.

Dashboard financeiro:

faturamento mês
recebido
pendente
ticket médio
faturamento por malharia
faturamento por serviço.

Permitir filtro:

mês
ano
malharia
tipo serviço.

TEMPO DE TRABALHO

Adicionar controle de tempo.

Opção manual:

Tempo gasto:
1h 35min.

E também criar cronômetro:

"Iniciar trabalho".

"Parar".

Registrar sessões.

Exemplo:

07/08
14:30 - 15:15
45 min

07/08
18:00 - 18:40
40 min

Tempo total:
1h25.

Calcular:

Receita/hora.

Exemplo:

Pedido R$ 150
Tempo: 1h15

R$/hora:
R$ 120/h.

Isso deve alimentar métricas.

ADMIN / CONFIGURAÇÕES

Criar área administrativa.

Por enquanto não existe autenticação real.

Criar "Modo administrador".

Pode existir PIN local opcional.

DEIXAR CLARO NO CÓDIGO:

isso NÃO é segurança real porque tudo está no frontend.

O PIN serve apenas para evitar edição acidental.

Admin pode alterar:

preços
serviços
faixas
valores adicionais
tamanhos
statuses
dados pessoais
nome do sistema
preferências
backup
restauração.

CONFIGURAÇÕES DO PERFIL

Campos:

nome
nome comercial
telefone
email
logo
cidade
observações.

Não exigir esses campos.

BUSCA GLOBAL

Criar busca global.

Pesquisar:

pedido
time
malharia
nome jogador
número jogador.

Exemplo:

pesquisar "João"

retornar:

PED-023
Atlético FC
João #10
M.

FILTROS

Pedidos deve permitir:

status
malharia
time
tipo serviço
data
pagamento
prioridade.

ORDENAÇÃO:

mais recente
mais antigo
prazo
maior valor
menor valor.

PRIORIDADE

Normal
Alta
Urgente.

PRAZO

Mostrar alerta:

Verde:
mais de 3 dias.

Amarelo:
faltam <= 3 dias.

Vermelho:
atrasado.

SERVIÇOS EXTRAS

Permitir adicionar extras ao pedido.

Exemplo:

Vetorização de escudo
R$ 20

Reconstrução de patrocinador
R$ 15

Alteração adicional
R$ 10.

Criar cadastro de extras padrão no admin.

Itens como:

criação de escudo
vetorização
reconstrução de logotipo
tratamento de imagem
elemento exclusivo

não fazem parte automaticamente do plano.

Deve ser possível adicionar como extra.

OBSERVAÇÕES

Cada pedido deve possuir:

observações internas.

Criar campo adicional futuramente para:

observações do cliente.

CHECKLIST DO PEDIDO

Criar checklist padrão configurável.

Exemplo:

Arte-base recebida
Escudo recebido
Patrocinadores recebidos
Lista de jogadores recebida
Arte aprovada
Nomes conferidos
Números conferidos
Tamanhos conferidos
Graduação concluída
Arquivos exportados
Arquivos enviados.

Permitir marcar manualmente.

Quando um pedido atingir "Pronto para produção", alertar se checklist obrigatório ainda estiver incompleto.

EVITAR ERROS

Antes de finalizar pedido criar botão:

"Conferência final".

Mostrar resumo:

Time
Quantidade
Total jogadores
Tamanhos
Nomes vazios
Números vazios
Duplicidade de números
Arquivos
Checklist
Valor
Pagamento.

Nomes e números vazios NÃO são erro porque são opcionais.

Mas mostrar informativamente.

Se houver jogadores com tamanho vazio:
bloquear finalização.

DUPLICIDADE

Detectar números duplicados.

Não bloquear.

Mostrar alerta:

"Há 2 jogadores utilizando o número 10."

Pode ser intencional.

RELATÓRIOS

Criar seção simples de relatórios.

Permitir saber:

faturamento por período
faturamento por malharia
pedidos por malharia
pedidos por tipo
tempo médio por serviço
receita/hora por serviço
receita/hora por malharia
quantidade média de uniformes
revisões médias.

Isso será importante para validar minha precificação.

DADOS DE DEMONSTRAÇÃO

Criar seed opcional.

Malharia:
Malharia Central

Time:
Atlético FC

Pedido:

PED-0001
Adaptação
17 peças
R$ 150.

Adicionar alguns jogadores fictícios.

Criar botão no admin:

"Carregar dados de demonstração".

Também:

"Apagar todos os dados".

Pedir confirmação forte antes de apagar.

BACKUP

Criar:

Exportar backup.

Arquivo:

uniformflow-backup-2026-08-07.json

Backup deve conter:

configurações
malharias
times
pedidos
jogadores
histórico
financeiro
arquivos quando tecnicamente viável.

Se arquivos deixarem o JSON muito pesado, criar estrutura ZIP usando JSZip.

Preferencialmente:

backup ZIP contendo:

database.json
/files/

Criar importação completa.

IMPORTANTE

Validar versão do backup.

Exemplo:

schemaVersion: 1.

Isso vai facilitar migrations futuras.

UX

O sistema deve ter:

toasts
confirmações
validação de formulário
empty states
feedback visual
atalhos
responsividade.

Evitar formulários gigantes.

Novo Pedido pode ser wizard:

Etapa 1
Malharia e time.

Etapa 2
Tipo de serviço e quantidade.

Etapa 3
Lista de jogadores.

Etapa 4
Arquivos e observações.

Etapa 5
Resumo e preço.

Permitir salvar rascunho.

ATALHOS ÚTEIS

Botões rápidos:

Novo Pedido
Nova Malharia
Nova Reposição
Importar CSV
Exportar CSV
Finalizar Pedido.

SEGURANÇA DE DADOS

Antes de operações destrutivas:

confirmação.

Nunca excluir malharia com pedidos sem confirmação explícita.

Preferencialmente utilizar soft delete/arquivamento.

Criar:

Arquivar malharia
Arquivar time
Arquivar pedido.

Não mostrar arquivados por padrão.

ESTRUTURA DO PROJETO

Organizar bem.

Exemplo:

src/
  components/
  pages/
  features/
    orders/
    clients/
    teams/
    finance/
    services/
    settings/
  db/
  repositories/
  services/
  hooks/
  utils/
  types/
  layouts/

Não concentrar tudo em App.tsx.

Criar componentes reutilizáveis.

Criar tipos TypeScript.

Evitar any.

QUALIDADE

Utilizar:

ESLint
Prettier

Criar README completo.

README deve explicar:

requisitos
instalação
npm install
npm run dev
npm run build
deploy GitHub Pages
arquitetura
persistência
backup.

GITHUB PAGES

Criar:

.github/workflows/deploy.yml

Deploy automático.

Garantir suporte a React Router em GitHub Pages.

Preferencialmente utilizar HashRouter para evitar problema de refresh em rotas.

Exemplo:

#/dashboard
#/orders
#/orders/PED-0001

Isso elimina necessidade de configuração especial de servidor.

ROADMAP FUTURO

Criar arquivo:

ROADMAP.md

Colocar funcionalidades futuras:

Supabase
login real
sincronização entre dispositivos
portal da malharia
upload em cloud storage
notificações
WhatsApp
PDF de orçamento
integração com Google Drive
multiusuário
permissões
API
integração direta com Moldes Master se algum dia existir possibilidade.

IMPORTANTE SOBRE FUTURA MIGRAÇÃO

Criar interfaces como:

OrderRepository
ClientRepository
TeamRepository
SettingsRepository

Implementação atual:

IndexedDbOrderRepository

Futuramente:

SupabaseOrderRepository.

A UI não deve depender diretamente do IndexedDB.

OBJETIVO FINAL

Quero um sistema que eu realmente consiga utilizar diariamente.

Ele não deve parecer um projeto acadêmico.

Deve parecer um pequeno SaaS profissional.

O principal objetivo é:

reduzir meu trabalho administrativo,
evitar erros,
centralizar informações,
acompanhar pedidos,
controlar valores,
organizar jogadores,
gerar CSV para o Corel/Moldes Master,
guardar histórico dos uniformes,
acompanhar lucratividade,
e permitir que futuramente eu consiga atender várias malharias sem perder organização.

IMPLEMENTAÇÃO

Antes de programar:

1. analise todos os requisitos;
2. proponha a arquitetura;
3. crie o modelo de dados;
4. crie o fluxo das telas;
5. crie a estrutura de pastas;
6. depois comece a implementação.

Não faça tudo em um único arquivo.

Implemente de forma incremental.

Primeiro faça uma fundação funcional.

Prioridade da primeira versão:

Dashboard
Malharias
Times
Pedidos
Precificação automática
Jogadores
CSV
Status
Arquivos/modelo final
Financeiro básico
Configurações
Backup.

Depois implemente os recursos complementares.

Sempre execute npm run build antes de considerar uma etapa concluída.

Corrija erros de TypeScript e ESLint.

Não deixe placeholders inúteis, telas vazias ou botões sem ação.

Quando uma funcionalidade ainda não tiver sido feita, não coloque botão fingindo que funciona.

No final:

- execute build;
- valide navegação;
- valide IndexedDB;
- valide cálculo dos cinco tipos de serviço;
- valide exportação CSV;
- valide backup;
- valide responsividade;
- documente como executar;
- documente como publicar no GitHub Pages.