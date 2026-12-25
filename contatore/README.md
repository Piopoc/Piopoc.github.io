# Contatore di Arrocco

Conta quante persone usano [Arrocco](https://piopoc.github.io/arrocco/), senza sapere chi sono. Gira su Cloudflare Workers con un database D1.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Piopoc/piopoc.github.io/tree/main/contatore)

- **Cosa conserva:** un numero casuale per profilo, il primo e l'ultimo giorno d'uso. Niente nomi, partite o indirizzi IP.
- **Dispositivi collegati:** condividono lo stesso numero e contano come una persona.
- **Chi spegne il conteggio nell'app:** la sua riga viene cancellata.
- `GET /` restituisce i totali, `POST /` segna un giorno d'uso.
