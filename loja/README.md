# Publicação na Google Play — cola

Material para preencher o Play Console. As imagens estão nesta pasta.

| Arquivo | Onde usar |
|---|---|
| `icone-512.png` | Ficha da loja → Ícone do app |
| `destaque-1024x500.png` | Ficha da loja → Recurso gráfico |
| Capturas de tela | Tirar no celular (veja abaixo) |

---

## 1. Criar app

| Campo | Valor |
|---|---|
| Nome do app | `Champs Élysées Conecta` |
| Idioma padrão | Português (Brasil) – pt-BR |
| App ou jogo | App |
| Gratuito ou pago | Gratuito |
| Declarações | Marcar as duas (políticas do Google Play e leis de exportação dos EUA) |

---

## 2. Ficha principal da loja

**Nome do app** (até 30 caracteres):

```
Champs Élysées Conecta
```

**Descrição breve** (até 80 caracteres):

```
App privado da Associação de Moradores do Champs Élysées, no Bairro Amizade.
```

**Descrição completa** (até 4000 caracteres):

```
O Champs Élysées Conecta é o app oficial da Associação de Moradores do Champs Élysées (Bairro Amizade, Jaraguá do Sul/SC) e reúne em um só lugar a comunicação entre a diretoria e os moradores, sem depender de grupos de mensagens onde os avisos importantes se perdem.

O acesso é exclusivo para moradores: só entra quem recebe um código de convite da diretoria da associação.

O QUE VOCÊ ENCONTRA NO APP

• Mural de Comunicados
Avisos oficiais da diretoria, com destaque para os urgentes e notificação no celular.

• Agenda de Reuniões
Datas, local e pauta das próximas reuniões. Confirme sua presença com um toque e consulte as atas das reuniões anteriores.

• Achados e Perdidos
Perdeu ou encontrou algo no bairro? Publique com foto e categoria. Busque por palavras e filtre por tipo de item.

• Sugestões e Ideias
Envie propostas de melhoria para o bairro e vote nas ideias dos vizinhos (cada morador vota uma vez). Acompanhe a resposta da diretoria.

PRIVACIDADE E SEGURANÇA

• Somente moradores convidados e ativos acessam o conteúdo.
• Seu endereço e e-mail ficam visíveis apenas para a diretoria.
• Você pode corrigir seus dados ou excluir sua conta a qualquer momento pelo próprio app.

Feito para todas as idades: letras grandes, alto contraste e botões fáceis de tocar.

Como entrar: peça seu código de convite à diretoria da associação e toque em "Primeiro acesso com convite".
```

**Gráficos:**
- Ícone do app: `icone-512.png`
- Recurso gráfico: `destaque-1024x500.png`
- Capturas de tela do telefone: de **2 a 8** imagens, tiradas no celular com o app aberto. Sugestão:
  1. Mural de Comunicados
  2. Agenda ou detalhe de uma reunião
  3. Achados e Perdidos (com fotos)
  4. Sugestões com votos
  5. Detalhe de uma sugestão ou de um item
  - **Cuidado:** não mostre endereço, e-mail ou telefone de moradores reais. Prefira usar conteúdo que você mesmo publicou.

---

## 3. Configurar o app (Painel → "Configurar seu app")

### Política de privacidade
```
https://champs-elysees-64bb8.web.app/privacidade.html
```

### Acesso ao app
- Escolha **"Todas ou algumas funcionalidades estão restritas"**.
- Adicione instruções:
  - Nome: `Conta de teste do revisor`
  - Nome de usuário: o e-mail da conta de teste (veja abaixo)
  - Senha: a senha da conta de teste
  - Outras informações:
    ```
    O app é restrito a moradores convidados pela associação. Esta conta de teste já está cadastrada e ativa. Toque em "Entrar" na tela inicial e use o e-mail e a senha acima.
    ```

**Criar a conta de teste:** no app, em Perfil → Administração → Gerar convite (tipo morador, observação "Revisor Google Play"). Depois saia, toque em "Primeiro acesso com convite" e crie a conta com um e-mail seu que não esteja em uso, por exemplo um Gmail novo. **Não bloqueie nem exclua essa conta**: a Google revisa de novo a cada atualização.

### Anúncios
**Não**, o app não contém anúncios.

### Classificação do conteúdo
- E-mail: o seu.
- Categoria: a opção de app **social / comunicação / conteúdo gerado por usuários**. Se não houver, use "Todos os outros tipos de app".
- Violência, sexo, linguagem, drogas, jogos de azar: **Não** para tudo.
- Os usuários interagem ou trocam conteúdo entre si? **Sim**. Moradores publicam itens e sugestões, visíveis para os outros moradores.
- Compartilha a localização do usuário com outros? **Não**.
- Compras digitais? **Não**.

### Público-alvo e conteúdo
- Faixa etária: **18 anos ou mais** (somente).
- O app não é destinado a crianças.

### App de notícias
**Não**.

### Apps governamentais
**Não**.

### Recursos financeiros
**O app não oferece nenhum recurso financeiro**.

### Apps de saúde
**Nenhum**.

### ID de publicidade
**Sim**, o app usa o ID de publicidade. Ele vem do Firebase Analytics, usado só para estatística de uso, sem anúncios. Finalidade: **Análise**.

### Segurança dos dados

**Visão geral:**
- O app coleta ou compartilha algum dos tipos de dados obrigatórios? **Sim**
- Todos os dados são criptografados em trânsito? **Sim**
- Como os usuários podem pedir a exclusão dos dados? Marque **as duas opções**: pelo app e pelo link:
  ```
  https://champs-elysees-64bb8.web.app/excluir-conta.html
  ```

**Dados coletados.** Nenhum é "compartilhado" com terceiros: o Google/Firebase atua como prestador de serviço. Nenhum é processado de forma efêmera.

| Categoria → tipo | Obrigatório? | Finalidades |
|---|---|---|
| Informações pessoais → **Nome** | Obrigatório | Funcionalidade do app, Gerenciamento da conta |
| Informações pessoais → **Endereço de e-mail** | Obrigatório | Funcionalidade do app, Gerenciamento da conta |
| Informações pessoais → **Endereço** | Obrigatório | Funcionalidade do app (confirmar que é morador) |
| Informações pessoais → **Número de telefone** | Opcional | Funcionalidade do app |
| Informações pessoais → **IDs do usuário** | Obrigatório | Funcionalidade do app, Gerenciamento da conta, Análise |
| Fotos e vídeos → **Fotos** | Opcional | Funcionalidade do app |
| Atividade no app → **Interações no app** | Obrigatório | Análise |
| Atividade no app → **Outro conteúdo gerado pelo usuário** | Opcional | Funcionalidade do app |
| Informações e desempenho do app → **Registros de falhas** | Obrigatório | Análise |
| Informações e desempenho do app → **Diagnóstico** | Obrigatório | Análise |
| IDs do dispositivo ou outros → **IDs do dispositivo ou outros** | Obrigatório | Funcionalidade do app (notificações), Análise |

Não coletamos: localização, contatos, dados financeiros, saúde, mensagens, áudio, arquivos, agenda, histórico de navegação.

### Categoria e dados de contato (Ficha da loja → Configurações)
- Categoria: **Social**
- E-mail de contato: **aparece publicamente**. Pode usar um Gmail criado só para o app.
- Site: `https://champs-elysees-64bb8.web.app`

---

## 4. Teste fechado (obrigatório para conta pessoal nova)

1. **Testar e lançar → Testes → Teste fechado → Criar faixa** (ou use a faixa "Alpha" que já existe).
2. **Testadores**: crie uma lista de e-mails com os moradores. São no mínimo **12**; convide uns 15.
3. **Criar versão**: envie o arquivo `.aab` (baixado do EAS) e use como notas da versão:
   ```
   <pt-BR>
   Primeira versão de teste: mural de comunicados, agenda de reuniões, achados e perdidos e sugestões com votação.
   </pt-BR>
   ```
4. **Analisar versão → Iniciar lançamento**. A Google faz uma análise rápida.
5. Depois da aprovação, copie o **link de participação** e mande para os testadores. Cada um abre o link no celular, toca em "Participar do teste" e instala pela Play Store.
6. Os testadores precisam **continuar inscritos por 14 dias seguidos**.
7. Depois dos 14 dias: **Painel → Solicitar acesso à produção**. Responda sobre o teste: quantos participaram, que feedback deram e o que foi melhorado (use os resultados do SUS).

Se o Console pedir alguma declaração que não está nesta cola (por exemplo, de permissão de fotos), tire um print e confira antes de responder.

---

## Atualização 1.3.0 (enquetes, pendências e presidência)

**Segurança dos dados**: acrescentar um tipo de dado.

| Categoria → tipo | Coleta | Finalidade |
|---|---|---|
| Informações financeiras → **Outras informações financeiras** (situação de pendência com a associação, registrada pela diretoria) | Obrigatória | Funcionalidade do app |

A pendência só é vista pelo próprio morador e pela diretoria, e é apagada quando regularizada.

**Notas da versão** (teste fechado):
```
<pt-BR>
Novidades: enquetes nas Ideias (uma ou várias respostas, voto anônimo), botão para mostrar a senha, aviso de pendência com a associação e hierarquia da diretoria com presidência.
</pt-BR>
```
