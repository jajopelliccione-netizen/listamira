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
GitHub Pages ammette un solo dominio per repo, quindi serve un repo separato:
1. nuovo repo con il contenuto di questa cartella nella radice, più un file `CNAME` con `snowday.listamirai.com`;
2. Settings → Pages → deploy dal branch principale;
3. nel DNS di listamirai.com un record `CNAME`: `snowday` → `jajopelliccione-netizen.github.io`;
4. in Pages spunta "Enforce HTTPS" quando diventa disponibile.
