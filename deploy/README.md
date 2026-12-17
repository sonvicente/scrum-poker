# Publicação na Oracle Cloud (Always Free)

> **Legado:** este roteiro descreve a versão antiga, com servidor Node (Express + Socket.IO) numa VM. O código atual roda na Cloudflare Workers (ver o README da raiz) e **não tem mais** `server/dist/main.js`. Use este guia só se voltar ao commit anterior à branch `feat/cloudflare`.

Passo a passo para colocar o Scrum Poker no ar de graça: uma VM Ubuntu na Oracle, um nome gratuito no DuckDNS e o Caddy emitindo o certificado HTTPS.

> **Importante:** este roteiro foi escrito, mas **não foi executado numa conta Oracle real**. Os limites do plano gratuito e os nomes dos menus mudam, então confira na documentação da Oracle durante o cadastro. O que foi verificado de ponta a ponta é o build de produção rodando localmente (`scripts/smoke.sh`).

## O que você vai precisar

- Conta na Oracle Cloud (o cadastro pede cartão só para verificação; ficando nos recursos "Always Free" não há cobrança).
- Conta no [DuckDNS](https://www.duckdns.org) (login com GitHub ou Google) e um nome, por exemplo `meutime`.

## Riscos conhecidos

- Em algumas regiões não há máquina Always Free disponível. Tente de novo em outro horário.
- A Oracle pode recolher máquinas gratuitas que ficam quase sem uso por muito tempo.
- As salas ficam só na memória do servidor: reiniciar o serviço apaga as salas abertas.

## 1. Criar a VM

1. Crie uma instância **Ubuntu** com uma forma marcada como *Always Free*.
2. Em *Networking*, reserve um **IP público** (Reserved Public IP) e associe à instância, para ele não mudar.
3. Na **Security List** (ou Network Security Group) da sub-rede, libere entrada TCP nas portas **80** e **443** (origem `0.0.0.0/0`).

## 2. Liberar as portas também no firewall do sistema

As imagens Ubuntu da Oracle trazem regras de `iptables` que bloqueiam tudo além do SSH, mesmo com a Security List liberada:

```bash
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save
```

## 3. Instalar Node 22 e baixar o projeto

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs git
sudo useradd --system --create-home --shell /usr/sbin/nologin scrumpoker
sudo git clone https://github.com/sonvicente/scrum-poker.git /opt/scrum-poker
sudo chown -R scrumpoker:scrumpoker /opt/scrum-poker
cd /opt/scrum-poker
sudo -u scrumpoker npm ci
sudo -u scrumpoker npm run build
```

## 4. Rodar como serviço

```bash
sudo cp deploy/scrum-poker.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now scrum-poker
curl localhost:3001/healthz   # deve responder: ok
```

## 5. Nome gratuito no DuckDNS

1. No site do DuckDNS, crie o nome (`meutime`) e aponte para o **IP público reservado**.
2. Guarde o token num arquivo só seu (nunca no repositório):

```bash
sudo mkdir -p /etc/scrum-poker
sudo tee /etc/scrum-poker/duckdns.env >/dev/null <<'ENV'
DUCKDNS_DOMAIN=meutime
DUCKDNS_TOKEN=cole-seu-token-aqui
ENV
sudo chmod 600 /etc/scrum-poker/duckdns.env
```

3. Agende a atualização a cada 5 minutos (`sudo crontab -e`):

```
*/5 * * * * set -a; . /etc/scrum-poker/duckdns.env; set +a; /opt/scrum-poker/deploy/duckdns-update.sh >/dev/null 2>&1
```

## 6. Caddy (HTTPS automático)

```bash
sudo apt-get install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt-get update && sudo apt-get install -y caddy
sudo cp deploy/Caddyfile /etc/caddy/Caddyfile      # troque SEUNOME pelo seu nome do DuckDNS
sudo systemctl reload caddy
```

Abra `https://meutime.duckdns.org`: deve carregar o app com cadeado. O primeiro acesso demora alguns segundos enquanto o certificado é emitido.

## Atualizar para uma nova versão

```bash
cd /opt/scrum-poker
sudo -u scrumpoker git pull
sudo -u scrumpoker npm ci && sudo -u scrumpoker npm run build
sudo systemctl restart scrum-poker
```

## Reservas

- **Só pelo IP, sem HTTPS:** libere a porta 3001 (Security List e `iptables`) e acesse `http://IP:3001`. Funciona, mas o navegador marca "não seguro" e algumas redes de empresa bloqueiam portas incomuns.
- **Render (plano gratuito):** serviço Web com *Build Command* `npm ci && npm run build` e *Start Command* `node server/dist/main.js`. O plano gratuito dorme depois de uns 15 minutos sem uso, então abra o link um pouco antes da reunião.

## Checklist de verificação

- [ ] `curl https://meutime.duckdns.org/healthz` responde `ok`
- [ ] Duas pessoas em redes diferentes entram na mesma sala pelo link
- [ ] Votar, revelar e reiniciar funcionam para os dois lados
- [ ] `sudo systemctl restart scrum-poker` e o app volta sozinho
- [ ] Depois de reiniciar a VM, o serviço sobe sem intervenção
