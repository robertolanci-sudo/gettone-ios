# Gettone per iOS

App per iPhone e iPad (iOS 16.4 o successivo). La cartella `www` è la stessa app web della versione browser: per aggiornarla basta sostituirla. Il guscio in Swift aggiunge vibrazione dei tasti, copia dei salvataggi nell'app File e "Apri in Gettone".

## Con Xcode sul Mac
1. Installa Xcode dall'App Store e aprilo una volta.
2. Apri `Gettone.xcodeproj`.
3. Target Gettone > Signing & Capabilities: scegli il tuo Team (va bene anche un Apple ID gratuito). Se l'identificativo risulta occupato, cambialo.
4. Collega l'iPhone, selezionalo in alto e premi Run.
5. Sull'iPhone attiva la Modalità sviluppatore se richiesto (Impostazioni > Privacy e sicurezza) e autorizza il tuo profilo in Impostazioni > Generali > VPN e gestione dispositivi.

Con un Apple ID gratuito l'app scade dopo 7 giorni e va reinstallata da Xcode; con l'account sviluppatore a pagamento dura un anno.

## Senza Xcode
1. Metti il contenuto di questa cartella, compresa `.github`, alla radice di un repository GitHub privato.
2. Actions > Gettone IPA parte da sola a ogni caricamento, oppure con Run workflow.
3. Scarica l'artefatto `Gettone-ipa`. In `Gettone-prova` trovi il registro e una schermata dall'iPhone simulato.
4. L'IPA non è firmato: va installato con FlekSt0re, AltStore o Sideloadly.

Un repository privato consuma i minuti macOS del piano GitHub, che contano di più di quelli Linux.

## Salvataggi
In File > Sul mio iPhone > Gettone > Salvataggi. Se la memoria interna viene svuotata, si ripristinano da soli all'avvio.

## Licenze
Motori e condizioni sono in `www/LEGGIMI.md`. Alcuni motori vietano l'uso commerciale: uso personale, niente vendita.
