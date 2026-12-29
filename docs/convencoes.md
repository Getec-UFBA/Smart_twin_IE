# Convenções de código e documentação

Vale para todo o repositório. O que dá para verificar automaticamente é cobrado pelo linter, no computador e no CI.

## Verificar antes de enviar

```bash
./run_tests.sh --lint   # ESLint (site e backend) e Ruff (IA)
./run_tests.sh          # todos os testes
```

| Parte | Ferramenta | Configuração | Corrigir automaticamente |
| :--- | :--- | :--- | :--- |
| `frontend/` | ESLint | `frontend/eslint.config.js` | `npm run lint -- --fix` |
| `backend/` | ESLint | `backend/eslint.config.mjs` | `npm run lint -- --fix` |
| `ai-service/` | Ruff | `ai-service/ruff.toml` | `ruff check --fix . && ruff format .` |

Nenhum aviso é aceito: no CI, aviso reprova igual a erro. Todas as regras recomendadas estão ligadas. Se uma delas reclamar, corrija o código em vez de desligá-la ou usar `eslint-disable`, `@ts-ignore` ou `# noqa`.

## Comentários

- Em português, com acentos, em frases normais: sem MAIÚSCULAS para dar ênfase e sem faixas como `=====`.
- Explicam **por que** o código é assim. Se o comentário só repete o que a linha faz, não escreva.
- Não contam a história da mudança ("novo", "agora", "antes era"): isso fica no Git.
- Código comentado não fica no repositório.

```ts
// Ruim: repete o código
// Busca o projeto
const project = await repository.findById(id);

// Bom: explica o que não dá para ver
// Uma imagem por vez: em paralelo, a IA fica sobrecarregada e responde 502 ou 503
for (const file of files) { ... }
```

### TypeScript

- `/** ... */` (JSDoc) descreve classes, componentes de tela e funções que não são óbvias pelo nome.
- `//` explica um trecho dentro da função.
- Os tipos já estão no TypeScript: não use `@param` só para repeti-los.
- Não use `any`. Para dados de tipo desconhecido, use `unknown` e confira antes de usar. Em `catch`, use as funções de `backend/src/utils/errors.ts` ou `frontend/src/services/errors.ts`.

### Python

- Docstrings no padrão PEP 257: resumo em uma linha e, se preciso, uma linha em branco e os detalhes.
- Todo módulo, classe e função pública tem docstring, inclusive nos testes.
- Linhas de até 120 caracteres.

## Copyright

Todo arquivo de código começa com esta linha, no formato de comentário da linguagem (nos scripts, logo depois do `#!`):

```ts
// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.
```

O texto completo está em [`LICENSE`](../LICENSE). Na virada do ano, atualize o `LICENSE` e os arquivos; o rodapé do site muda sozinho.

## Nomes

- Código em inglês (`createInspection`), textos e comentários em português.
- Componentes e classes em `PascalCase`, funções e variáveis em `camelCase` (TypeScript) ou `snake_case` (Python).
- Textos que aparecem no site ficam em `frontend/src/locales/`, nos dois idiomas.

## Commits

Padrão [Conventional Commits](https://www.conventionalcommits.org/pt-br/): `tipo(área): resumo`.

| Tipo | Quando usar |
| :--- | :--- |
| `feat` | Função nova |
| `fix` | Correção de erro |
| `style` | Formato, comentários ou visual, sem mudar o funcionamento |
| `refactor` | Reorganização do código, sem mudar o funcionamento |
| `docs` | Só documentação |
| `test` | Só testes |
| `chore` | Dependências, scripts e configuração |

## Documentação

- Mudou uma rota, um campo do banco ou uma variável de ambiente? Atualize o documento correspondente no mesmo commit.
- Exemplos usam dados fictícios. Nunca coloque e-mail, nome, UID ou chave reais.
- Indique arquivos e funções, não números de linha, que mudam a cada edição.
