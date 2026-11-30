# Verification

## 5.3 Prova real do dono

Commit testado: `3e5c254` (2026-11-29). Comando: `dotnet run --project Esclari.Api -- ia provar-google`, com `GEMINI_CHAVE` definida só no processo (chave não registrada aqui).

```
ok chat gemini-3.1-flash-lite: tipo sem_base
ok chat-imagem gemini-3.1-flash-lite: tipo fora_do_escopo
ok embeddings gemini-embedding-001: 1536 posições, norma 1.000
ok chave-invalida: recusada com 400
exit 0
```
