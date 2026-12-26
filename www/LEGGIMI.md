# Gettone

Emulatore di console classiche per iPhone e iPad, come web app installabile. Non serve compilare nulla: sono file statici.

## Giocare subito al computer
Non serve il server: apri con un doppio clic il file unico `Gettone.html` (consegnato a parte). Questa cartella invece va messa online: aperta dal disco non funziona.

## Mettere online
1. Copia il contenuto di questa cartella in una cartella servita dal tuo web server, per esempio un sottodominio dedicato.
2. Il sito deve essere in **HTTPS**: senza, iOS non attiva la modalità offline e il caricamento dei giochi non funziona.
3. Non serve altro: niente database, PHP o Node. Le ROM non passano mai dal server.

Esempio nginx:

    server {
        listen 443 ssl http2;
        server_name gioca.example.com;
        root /var/www/gettone;
        location = /sw.js { add_header Cache-Control "no-cache"; }
    }

## Installare su iPhone o iPad
1. Apri l'indirizzo in Safari.
2. Condividi > Aggiungi alla schermata Home.
3. Apri Gettone dalla Home e carica le ROM da lì: l'app installata ha una memoria separata da Safari.

## File accettati
- NES .nes · Super Nintendo .sfc .smc · Game Boy .gb .gbc · Game Boy Advance .gba
- Mega Drive .md .gen .smd · Master System .sms · Game Gear .gg
- PlayStation .chd .pbp, oppure .cue e .bin insieme in uno ZIP
- PC Engine .pce · Atari 2600 .a26 · Atari 7800 .a78 · Neo Geo Pocket .ngp .ngc · WonderSwan .ws .wsc
- Neo Geo e arcade: ZIP di MAME/FinalBurn Neo, vedi sotto
- ZIP, 7z e RAR. I .bin chiedono per quale console sono.

## Neo Geo e arcade
- **BIOS Neo Geo**: è incluso nullbios, un sostituto libero (LGPL-3.0, sorgenti con le modifiche in `nullbios-sorgenti.zip`). Non è completo: se un gioco non va, usa l'originale.
- **BIOS originale**: se ce l'hai, aggiungi una volta sola `neogeo.zip` (il BIOS) come se fosse un gioco. Finisce tra i file di sistema e vale per tutti i titoli.
- Lascia gli ZIP come sono, senza scompattarli. Se li hai rinominati, Gettone prova a riconoscerli dal contenuto.
- Due motori: **FinalBurn Neo** (predefinito, romset recenti) e **MAME 2003-Plus** (romset di quell'epoca). Per i giochi che stanno in entrambi si cambia da "⋯" sulla cartuccia.
- Le varianti possono richiedere anche lo ZIP del gioco principale: prima di partire Gettone controlla e dice quale manca.
- Impostazioni: BIOS da sala giochi, console di casa o Universe BIOS. Nel menu di gioco: fuoco automatico e numero di tasti.
- Non ci sono i cabinati 3D dei primi 2000 come Naomi e Atomiswave.

## Tastiera
Frecce per muoversi, Z X A S per i pulsanti, Q W i dorsali, 5 o Maiuscolo Gettone (o Select), 1 o Invio Start 1P, 2 Start 2P, Tab avanti veloce, Esc menu. Giocatore 2: I J K L per muoversi, N M , . per i pulsanti; oppure un secondo controller Bluetooth. Si cambiano, console per console, da Menu > Tasti della tastiera.

## Modificare
- `olddump.js`: riordina i dump vecchi (per ora Metal Slug 5 `ms5_*.rom`)
- `arcade.js`: catalogo e controllo dei romset
- `systems.js`: console, pulsanti e posizioni
- `keys.js`: tastiera e scelta dei tasti
- `pad.js`: controller touch e gamepad Bluetooth
- `play.js`: partita, salvataggi, menu · `app.js`: raccolta · `style.css`: aspetto e colori
- Dopo ogni modifica cambia `VERSIONE` in `sw.js`, altrimenti i dispositivi tengono la copia vecchia.

## Licenze
- Motore: EmulatorJS 4.2.3, GPL-3.0, sorgenti su https://github.com/EmulatorJS/EmulatorJS. I file in `engine/` sono minimizzati o ricompressi; l'aggiunta `engine/unzip.js` ha la stessa licenza, e `extract7z.js` ha una piccola correzione.
- Ogni file in `engine/cores/` è uno ZIP con dentro la licenza del proprio motore, quando fornita. Snes9x, Genesis Plus GX, FinalBurn Neo e MAME 2003-Plus vietano l'uso commerciale: va bene per uso personale, non per vendere l'app o offrirla a pagamento.
- Carattere: Archivo, SIL Open Font License.
- Nessuna ROM è inclusa. Usa copie di giochi che possiedi o giochi liberi.
