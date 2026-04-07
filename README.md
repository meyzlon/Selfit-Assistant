# Selfit Assistent - MVP Recepcao

MVP web para controle de vendas/atendimentos da recepcao de academia (3 colaboradores), com dashboards diario/semanal/mensal, metas, projecoes, exportacao e area de lembretes/checklist.

## Stack

- Next.js 16 (App Router) + TypeScript
- Prisma + SQLite (producao simples com volume persistente)
- Tailwind CSS + shadcn/ui
- Recharts
- Auth custom com cookie assinado (`gym_session`) e permissao por perfil (`ADMIN` / `COLLABORATOR`)

## Decisoes de negocio implementadas

- `ADMIN` ve e edita tudo (qualquer data/colaborador).
- `COLLABORATOR` cria/edita apenas os proprios registros e somente no dia atual.
- Maximo de 1 registro por colaborador por dia (`@@unique([userId, date])`).
- Ao escolher data no Registro Diario, o sistema busca automaticamente registro existente e entra em modo edicao.

## Estrutura

- `app/` rotas e telas
- `src/components/` componentes de UI/layout/forms/charts
- `src/lib/` auth, db, schemas, services, utils
- `prisma/schema.prisma` modelo de dados
- `prisma/seed.ts` seed de admin padrao
- `prisma/migrations/` SQL inicial
- `docker-compose.prod.yml` deploy de producao com volume persistente

## Modelo de dados

- `User`: id, name, email, passwordHash, role, createdAt
- `DailyReport`: id, userId, date, visitsPresential, whatsappSalesChats, lightPlansSold, plusPlansSold, megaPlusPlansSold, lightMonthlyPlansSold, plusMonthlyPlansSold, plusDiscountApplied, megaDiscountApplied, plansSold, dayuseSold, recoveryActionsCount, recoveryActionUnitValue, newMemberships, cancellations, gympassSignups, notes, createdAt, updatedAt
- `MonthlyTarget`: id, month, targetPlansSold, targetWhatsappSalesChats?, targetNewMemberships?, targetConversionRate?, averagePlanTicket?, createdAt, updatedAt
- `ReminderItem`: id, userId, title, notes, taskDate, startTime, endTime, remindAt, isDone, createdAt, updatedAt
- `RecoverySettings`: id (singleton), debtorStudentsCount, recoveryActionValue, createdAt, updatedAt

## Regras comerciais aplicadas

- Light Padrao: `R$ 119,90`
- Plus Padrao: `R$ 149,90`
- Mega Plus Padrao: `R$ 159,90`
- Light Mensal (avulso): `R$ 179,90`
- Plus Mensal (avulso): `R$ 199,90`
- Day Use: `R$ 39,90`
- Desconto 1o mes Plus/Mega Plus: `R$ 29,90`
- Gympass: contabilizado em quantidade, sem valor no caixa.
- Referencia Gympass: a cada `5` inscricoes equivale a `R$ 129,90`.
- Acoes de recuperacao: quantidade recuperada no dia x valor configurado no Admin.

## Instalacao

1. Instalar dependencias:

```bash
npm install
```

2. Configurar ambiente:

```bash
cp .env.example .env
```

3. Gerar Prisma Client:

```bash
npm run prisma:generate
```

4. Subir schema no SQLite:

```bash
npm run db:bootstrap
```

5. Popular admin padrao:

```bash
npm run prisma:seed
```

## Rodar em desenvolvimento

```bash
npm run dev
```

## Executar com 1 clique (Windows)

- Clique duas vezes em `iniciar-selfit.cmd` para iniciar tudo e abrir o sistema.
- O sistema abre em `http://localhost:3000/login`.
- Para encerrar, use `parar-selfit.cmd`.
- Para acesso por outro computador na mesma rede, use `iniciar-selfit-rede.cmd`.
- Esse modo mostra no terminal a URL de rede no formato `http://IP_DO_PC:3000/login`.

## Rodar build de producao

```bash
npm run build
npm run start
```

## Migrations (fluxo recomendado)

Com Node LTS (ex.: 20/22), use:

```bash
npm run prisma:migrate
```

Para ambiente de producao, use sempre:

```bash
npm run prisma:migrate
```

Se houver erro de schema engine no ambiente local, use o fallback ja incluido:

```bash
npm run db:bootstrap
```

## Credenciais padrao (seed)

- Email: `admin@academia.local`
- Senha: `admin123`

Troque essa senha no primeiro acesso.

Para producao, configure no `.env`:

- `ADMIN_EMAIL`
- `ADMIN_PASSWORD`
- `ADMIN_NAME`
- `SESSION_COOKIE_SECURE` (`false` para acesso HTTP em rede local; `true` ao usar HTTPS)

## Como trocar senha do admin

1. Entrar com admin.
2. Ir em `Admin > Usuarios`.
3. Clicar em editar no usuario admin.
4. Preencher `Nova senha (opcional)` e salvar.

## Como usar o sistema

1. **Login**
- Acessar `/login` e autenticar.

2. **Registro Diario**
- Ir em `Registro Diario`.
- Selecionar data (e colaborador, se admin).
- Preencher campos obrigatorios e salvar.

3. **Dashboard**
- Ir em `Dashboard`.
- Alternar `Dia / Semana / Mes`.
- Ver cards, rankings, tendencia, meta e projecao.

4. **Metas**
- Ir em `Admin > Metas`.
- Definir meta por mes (`YYYY-MM`) e ticket medio opcional.

5. **Acoes de recuperacao**
- Ir em `Admin > Acoes de recuperacao`.
- Configurar:
  - quantidade de alunos com saldo devedor
  - valor da acao (R$)
- No `Registro Diario`, preencher `Acoes de Recuperacao`.
- O saldo devedor e ajustado automaticamente ao salvar/editar/excluir recuperacoes.

6. **Relatorios**
- Ir em `Relatorios`.
- Selecionar mes.
- Exportar CSV (detalhado + totais consolidados).
- Exportar Power BI (`.zip`) com:
  - CSV detalhado
  - CSV resumo por dia
  - tema dark para importacao no Power BI
  - guia rapido (`README-powerbi.txt`)

7. **Lembretes**
- Ir em `Lembretes`.
- Criar anotacoes/checklist por colaborador.
- Definir horario inicial/final e lembrete com notificacao do navegador.

## Formulas exibidas na UI

- Conversao:
  - `planos_vendidos / max(1, atendimentos_presenciais + atendimento_whatsapp)`
- Faturamento real do dia/mes:
  - `Light*119,90 + Plus_sem_desc*149,90 + Plus_desc*29,90 + Mega_sem_desc*159,90 + Mega_desc*29,90 + LightMensal*179,90 + PlusMensal*199,90 + DayUse*39,90`
- Projecao mensal:
  - `media diaria atual = plans_sold / dias decorridos`
  - `projecao = media diaria atual * dias do mes`

## Endpoints principais

- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `GET|POST /api/users`
- `PUT|DELETE /api/users/:id`
- `GET|POST /api/daily-reports`
- `GET|POST /api/targets`
- `GET|POST /api/recovery-settings`
- `GET /api/dashboard`
- `GET /api/health`
- `GET /api/export/csv?month=YYYY-MM`
- `GET /api/export/powerbi?month=YYYY-MM`
- `GET|POST /api/reminders`
- `PATCH|DELETE /api/reminders/:id`

## Oficializar e liberar acesso para parceiros

### 1) Preparar ambiente de producao

1. Configure `.env` com segredo forte:

```bash
SESSION_SECRET="gere-um-segredo-longo"
SESSION_COOKIE_SECURE="false"
ADMIN_EMAIL="admin@seudominio.com"
ADMIN_PASSWORD="senha-forte"
ADMIN_NAME="Administrador"
```

2. Suba a aplicacao com Docker:

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

3. Verifique saude:

```bash
curl http://localhost:3000/api/health
```

### 2) Liberar acesso externo

- Acesso inicial: `http://IP_DO_SERVIDOR:3000`
- Opcional recomendado: configurar dominio e HTTPS via proxy reverso (Nginx/Caddy).

### 3) Cadastrar parceiros/colaboradores

1. Login com admin.
2. Ir em `Admin > Usuarios`.
3. Criar contas para parceiros (perfil `ADMIN`) e equipe (perfil `COLLABORATOR`).

### 4) Backup e operacao

- O banco SQLite de producao fica no volume Docker `selfit_sqlite_data`.
- Faça backup periodico do arquivo `prod.db` desse volume.
- Monitore endpoint `/api/health`.

## Teste manual (criterios de aceitacao)

- Login como colaborador e lancamento de numeros do dia.
- Dashboard mensal consolidando colaboradores (admin).
- Projecao mensal muda conforme novos dados.
- Alterar meta mensal em Admin e refletir no dashboard.
- Exportar CSV do mes.
- Nao permitir 2 registros no mesmo dia para o mesmo colaborador.

## Backlog (nao implementado neste MVP)

- Empacotar como Desktop (Tauri/Electron) e gerar instalador
- Integracao WhatsApp/CRM
- Auditoria/log de alteracoes
- Controle financeiro detalhado (planos por tipo, descontos, formas de pagamento)
- Multi-unidade (varias academias)
