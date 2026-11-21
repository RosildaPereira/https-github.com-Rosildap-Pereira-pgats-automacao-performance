# PGATS – Testes de Performance com JMeter (API de Pets)

Trabalho Extra (valendo 1 ponto) da Pós-Graduação em Automação de Testes de Software.

Plano de testes Apache JMeter com **dois modelos de carga** (fechado e aberto), autenticando antes de consultar os endpoints `POST /pets` e `GET /pets`.

## Requisitos atendidos

| Requisito | Como foi atendido |
| --- | --- |
| Thread Group com carga de **modelo fechado** | `TG - Modelo Fechado` (Thread Group padrão) |
| Thread Group com carga de **modelo aberto** | `TG - Modelo Aberto` (Open Model Thread Group) |
| `POST /pets` e `GET /pets` em ambos | Samplers HTTP nos dois grupos |
| Login antes das consultas | `POST /login` + extração do JWT (`$.token`) |

## Arquivo do projeto

```text
jmeter/api-pets-performance.jmx
```

## API utilizada

[tiagotaq/api-de-pets](https://github.com/tiagotaq/api-de-pets) — API REST em memória com JWT.

Credencial usada no teste (usuário seed da API):

- **username:** `tiago`
- **password:** `123456`

## Fluxo de cada usuário virtual

1. `POST /login` → extrai `token` (JSON Path `$.token`)
2. `POST /pets` com `Authorization: Bearer ${token}` e nome único (`Pet…-${__UUID()}`)
3. `GET /pets` com o mesmo token

Asserções: login `200`, cadastro `201`, listagem `200`.

## Modelos de carga

| | Modelo Fechado | Modelo Aberto |
| --- | --- | --- |
| Componente | Thread Group | Open Model Thread Group |
| Configuração | 30 threads, ramp-up 10 s, duração 45 s, loop infinito | `pause(55 sec) rate(5/sec) random_arrivals(45 sec)` |
| Comportamento | População fixa; a vazão cai se a API ficar lenta | Chegadas independentes do tempo de resposta |
| Login | Once Only Controller (1x por VU) | A cada chegada (1 iteração = 1 usuário) |

O Test Plan está com **Run Thread Groups consecutively** (`serialize_threadgroups=true`). O `pause(55 sec)` no schedule do modelo aberto evita que o Open Model “compense” tempo perdido e dispare todas as chegadas de uma vez (comportamento do schedule relativo ao início do teste).

## Pré-requisitos

- Node.js
- Apache JMeter **5.5+** (Open Model Thread Group; testado com 5.6.3)
- API de pets rodando em `http://localhost:3000`

## Como executar

### 1. Subir a API

```bash
git clone https://github.com/tiagotaq/api-de-pets.git
cd api-de-pets
npm install
npm start
```

### 2. Abrir / rodar o JMeter

**GUI**

1. File → Open → `jmeter/api-pets-performance.jmx`
2. Selecione **Summary Report**
3. Start (▶)

**CLI**

```bash
jmeter -n -t jmeter/api-pets-performance.jmx -l results/resultados.jtl -e -o results/report
```

Tempo total aproximado: ~1 min 40 s (fechado ~45 s + aberto ~45 s, com a pausa do schedule).

## Estrutura do plano

```text
PGATS - Performance API de Pets
├── HTTP Request Defaults (localhost:3000)
├── HTTP Header Manager (Content-Type / Accept JSON)
├── TG - Modelo Fechado
│   ├── Login (uma vez por VU) → POST /login + extrator de token
│   ├── Fluxo autenticado
│   │   ├── Authorization Bearer
│   │   ├── POST /pets
│   │   └── GET /pets
│   └── Think time 500ms
├── TG - Modelo Aberto
│   ├── POST /login + extrator de token
│   └── Fluxo autenticado (POST /pets + GET /pets)
├── Summary Report
└── View Results Tree (desabilitado – só para debug)
```
