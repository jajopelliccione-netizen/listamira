# Snow Day — prenotazioni

Pagina di prenotazione (`index.html`) e pannello admin (`admin/`) per il Snow Day di Ovindoli.
La cartella è **autonoma**: non usa file del resto del sito, quindi può stare dentro questo repo
(`listamirai.com/snowday/`) oppure da sola in un altro repo su `snowday.listamirai.com`.

## Dati dell'evento
Tutto (date, prezzi, pacchetti, scadenza) è in `config.json`. Per chiudere le prenotazioni: `"bookingsOpen": false`.
Per mostrare il pulsante dell'autorizzazione: metti il PDF in questa cartella e scrivi il nome in `"authorizationUrl"`.

## Database
Le prenotazioni finiscono in Firestore, collezione `snowday_bookings`. Le regole sono nel blocco
"SNOW DAY" di `../firestore.rules`: vanno copiate in Firebase Console → Firestore → Regole → Pubblica
(tenendo la tua email admin già presente).

## Dominio snowday.listamirai.com
GitHub Pages ammette un solo dominio per repo. Per questo c'è un secondo repo (`snowday`) che contiene solo il
workflow `pages-workflow.yml` e ripubblica questa cartella ogni mezz'ora (o subito con "Run workflow").
Così si modifica tutto qui e il sottodominio si aggiorna da solo. DNS: record `CNAME` `snowday` → `jajopelliccione-netizen.github.io`.

## Documenti
I testi da leggere (lettere e liberatorie) sono in `documenti/*.html` (+ PDF); i moduli da stampare in `documenti/modulo-adesione-*.pdf|docx`.
Prima di inviare la prenotazione ogni utente deve leggerli fino in fondo (maggiorenni e/o minorenni, secondo i partecipanti).
