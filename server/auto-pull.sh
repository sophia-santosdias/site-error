#!/bin/bash
# Roda via systemd timer (site-error-pull.timer) pra manter o jarvis atualizado
# com o que for empurrado pro GitHub, sem precisar de ninguem entrar por SSH.
set -e
cd "$(dirname "$0")/.."

if [ -n "$(git status --porcelain)" ]; then
  echo "$(date): pulando, tem coisa pendente sem commitar (use o botao Sincronizar primeiro)"
  exit 0
fi

antes=$(git rev-parse HEAD)
git pull --quiet
depois=$(git rev-parse HEAD)

if [ "$antes" != "$depois" ]; then
  echo "$(date): atualizado de $antes para $depois"
  if git diff --name-only "$antes" "$depois" | grep -q '^server/'; then
    echo "$(date): arquivos do servidor mudaram, reiniciando site-error"
    sudo systemctl restart site-error
  fi
else
  echo "$(date): ja estava atualizado"
fi
