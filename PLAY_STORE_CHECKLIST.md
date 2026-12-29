# Checklist pubblicazione Google Play Console — Italia Meteo Allerta Live

Tutto il codice, le pagine legali e i file di configurazione sono pronti in questa repository.
Il pacchetto Android firmato (`.aab`) va generato in locale con **Bubblewrap CLI** dopo aver pubblicato l'app su **Render Free**.

---

## 1. Hosting gratuito senza carta (Render Free)

1. Carica questo progetto su un repository **GitHub** (pubblico o privato).
2. Vai su [render.com](https://render.com) → registrati con GitHub (**nessuna carta richiesta**).
3. Clicca **New + → Blueprint** (oppure **Web Service** selezionando la repo): il file `render.yaml` è già configurato con:
   - Piano: `free` (`0 €/mese`, 750 ore/mese)
   - Build: `npm install --include=dev && npm run build`
   - Start: `./node_modules/.bin/tsx server.ts`
   - Health check: `/healthz`
4. Al termine del deploy annota il tuo URL HTTPS definitivo (es. `https://italia-meteo-allerta-live.onrender.com`).
5. Verifica che questi URL rispondano correttamente dal browser:
   - `https://<TUO-DOMINIO>/healthz` → `{"ok":true,...}`
   - `https://<TUO-DOMINIO>/privacy-policy.html`
   - `https://<TUO-DOMINIO>/terms.html`
   - `https://<TUO-DOMINIO>/.well-known/assetlinks.json` (JSON valido)
6. **Keep-alive gratuito (opzionale, consigliato):** crea un monitor gratuito su [cron-job.org](https://cron-job.org) che invia un `GET` ogni **10 minuti** a `https://<TUO-DOMINIO>/healthz` per evitare che il piano gratuito si addormenti dopo 15 minuti di inattività.

---

## 2. Generazione del file `.aab` con Bubblewrap CLI

1. Aggiorna nel file `twa-manifest.json` l'URL di `host`, `iconUrl`, `maskableIconUrl` e `webManifestUrl` sostituendo `italia-meteo-allerta-live.onrender.com` con il tuo dominio Render effettivo (se diverso).
2. Sul tuo computer (con **Node.js 18+** installato), nella cartella del progetto esegui:
   ```bash
   npm i -g @bubblewrap/cli
   bubblewrap doctor
   bubblewrap update
   bubblewrap build
   ```
   - Al primo avvio Bubblewrap creerà la chiave di firma `android.keystore` (conservala al sicuro insieme alla password!).
   - Al termine troverai il file **`app-release-bundle.aab`** pronto per Google Play Console.

---

## 3. Collegamento dominio (elimina la barra di Chrome nell'app)

1. Carica `app-release-bundle.aab` su Google Play Console (anche in **Test interno**).
2. Vai in **Versione → Configurazione → Firma dell'app** e copia il valore **SHA-256** della *Chiave di firma dell'app* (App signing key).
3. Incolla quel valore al posto di `REPLACE_WITH_PLAY_APP_SIGNING_SHA256` dentro:
   `public/.well-known/assetlinks.json`
4. Fai commit e push su GitHub (Render ridistribuirà automaticamente il file).
5. Verifica su Play Console o su [Digital Asset Links Tester](https://developers.google.com/digital-asset-links/tools/generator) che `it.strutturalmente.italiameteoallertalive` risulti verificato.

---

## 4. Testi pronti da incollare in Google Play Console

### Dettagli app
- **Nome app** *(max 30 caratteri)*:
  `Italia Meteo Allerta Live`
- **Breve descrizione** *(max 80 caratteri)*:
  `Allerte Protezione Civile, meteo, sensori regionali e terremoti INGV live.`
- **Categoria**: `Meteo`
- **Tag**: `Meteo`, `Utilità`
- **Prezzo**: `Gratuita`
- **Annunci**: `No, la mia app non contiene annunci`
- **Email contatto sviluppatore**: `strutturalmenteing@gmail.com`
- **URL Informativa sulla privacy**: `https://<TUO-DOMINIO>/privacy-policy.html`

### Descrizione completa
```text
Italia Meteo Allerta Live è un’app civica gratuita, leggera e senza pubblicità per consultare rapidamente allerte meteo-idrogeologiche, previsioni locali, sensori regionali e terremoti in Italia.

Cosa trovi nell’app:
• Allerte ufficiali di oggi e domani per ogni comune italiano (rischio idraulico, temporali, idrogeologico) basate sui bollettini del Dipartimento della Protezione Civile (DPC).
• Mappa regionale e nazionale interattiva delle zone di criticità.
• Previsioni meteo orarie (24 ore) e settimanali (7 giorni) con temperature, pioggia, vento, UV, alba e tramonto.
• Sensori meteo-idrometrici ufficiali delle reti regionali (Liguria, Piemonte, Valle d’Aosta, Lombardia, Emilia-Romagna, Friuli-Venezia Giulia, Trentino-Alto Adige) con soglie idrometriche S1/S2/S3, più stazioni volontarie di supporto entro 50 km.
• Terremoti INGV in tempo reale con distanza dal tuo comune.
• Ordinanze e recapiti comunali quando presenti allerte attive, più la sezione Info con norme di comportamento e legenda completa.

Progetto civico gratuito sviluppato da Ing. Davide Bellegoni · Strutturalmente Ingegneria · Volontario di Protezione Civile.

⚠️ AVVISO NON ISTITUZIONALE
Questa applicazione è un progetto indipendente e NON è affiliata, patrocinata né gestita dal Dipartimento della Protezione Civile, da Regioni, Comuni o altri enti governativi. Non sostituisce i bollettini ufficiali né le comunicazioni delle autorità. In caso di emergenza chiama sempre il 112.

Fonti ufficiali e Open Data:
• Dipartimento della Protezione Civile: https://mappe.protezionecivile.gov.it/it/mappe-rischi/bollettino-di-criticita/
• INGV Terremoti: https://terremoti.ingv.it/
• Meteo 3R: https://www.meteo3r.it/
• MeteoAlarm: https://meteoalarm.org/
• Open-Meteo: https://open-meteo.com/
• Italia Meteo Network: https://italiameteonetwork.it/
• Io Non Rischio: https://iononrischio.protezionecivile.it/
```

---

## 5. Risposte per la scheda "Sicurezza dei dati" (Data Safety)

- **La tua app raccoglie o condivide dati degli utenti?**
  Se vuoi dichiarare la massima trasparenza sulla funzione GPS opzionale:
  - Seleziona **Sì** → **Posizione** → *Posizione approssimativa* (e/o *precisa*), spunta:
    - Raccolto: **Sì** (ma **elaborato solo temporaneamente / ephemeral** per individuare il comune)
    - Condiviso con terzi: **No**
    - Obbligatorio: **No** (l'utente può cercare manualmente qualsiasi comune)
    - Finalità: **Funzionalità dell'app**
- **Dati personali, email, nome, pagamenti, foto, contatti, attività app**: **Nessuno**.
- **Tutti i dati sono crittografati in transito?** **Sì** (HTTPS).
- **Richiedi eliminazione account?** **Non applicabile** (nessun account).

---

## 6. Grafiche pronte da caricare su Play Console

- **Icona alta risoluzione (512×512 PNG)**: `public/pwa-512x512.png`
- **Grafica in primo piano (1024×500 PNG)**: `store/feature-graphic.png`
- **Screenshot telefono**: acquisisci 4–6 screenshot reali dall'app installata su smartphone (Home con allerta e mappa, Previsioni 7 giorni, Sensori regionali, Tab Allerte nazionale, Tab Sismi INGV, Tab Info).
