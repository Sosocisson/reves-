# 🌙 Carnet de rêves

Un journal de rêves pour iPhone et iPad, rangé comme un vrai carnet : un intercalaire par année, des onglets par mois, puis une page par jour, avec autant de rêves que tu veux chaque jour.

## Fonctionnalités

- ✍️ **Saisie ultra rapide** : le bouton « Noter un rêve » ouvre une page déjà datée de la nuit. Brouillon enregistré automatiquement.
- 🎙️ **Dictée vocale** en français (ou le micro 🎙️ du clavier iOS).
- 📚 **Autant d'années que tu veux** : le bouton **+** sous les intercalaires ouvre n'importe quelle année, passée ou à venir (de 1900 à 2100). Le 1er janvier, l'intercalaire de la nouvelle année apparaît tout seul.
- 🔄 **Synchronisation iPhone ↔ iPad** : mêmes rêves partout, chiffrés, via un dépôt GitHub privé (voir § 4).
- 🔔 **Rappel du matin** : une notification à l'heure et aux jours de ton choix.
- 📖 **Carnet PDF** façon livre : couverture, sommaire, intercalaires par année et par mois, numéros de page, texte justifié. Format A5 ou A4.
- 🎨 **Paramètres** : thème jour/nuit, 6 couleurs, 5 écritures (classique, élégante, manuscrite, moderne, machine à écrire), taille du texte, papier ligné, à points ou uni.
- 💾 **Sauvegarde** dans Fichiers / iCloud Drive, restauration sans doublons, rappel de sauvegarde.
- 🔒 **Code secret** à 4 chiffres (facultatif).
- 🕰️ **« Ce jour-là »** : les rêves du même jour les années précédentes.
- 🏷️ Étiquettes personnalisables, 🔎 recherche, 📴 fonctionne hors connexion.

## 1. Mettre l'app en ligne (GitHub Pages)

1. Crée un dépôt **public** sur GitHub (par exemple `carnet-de-reves`).
2. Envoie **tout le contenu** de ce dossier à la racine du dépôt (**Add file → Upload files**, glisse tous les fichiers et dossiers, y compris `.github`).
   > Le dossier `.github` est caché sur Mac : dans le Finder, appuie sur **Cmd + Maj + .** pour l'afficher.
3. **Settings → Pages** : *Deploy from a branch*, branche `main`, dossier `/ (root)`, **Save**.
4. Une minute plus tard, l'app est en ligne : `https://TON-PSEUDO.github.io/carnet-de-reves/`

## 2. L'installer sur iPhone / iPad

Ouvre l'adresse dans **Safari** → **Partager** → **Sur l'écran d'accueil**. Ouvre ensuite toujours le carnet depuis son icône 🌙.

## 3. Activer le rappel du matin (une seule fois, environ 3 minutes)

Les notifications ont besoin d'iOS 16.4 ou plus récent et de l'app installée sur l'écran d'accueil.

1. Dans l'app : **⚙️ Paramètres → Rappel du matin**. Choisis l'heure, les jours et le message, puis touche **Autoriser les notifications**.
2. Touche **Copier le code**.
3. Sur GitHub : ton dépôt → **Settings → Secrets and variables → Actions → New repository secret**.
   - Name : `RAPPEL_CONFIG`
   - Secret : colle le code
4. Onglet **Actions** : si GitHub le demande, active les workflows. Ensuite **Rappel du matin → Run workflow** pour recevoir une notification de test.

Un petit robot GitHub (fichier `.github/workflows/rappel-du-matin.yml`) se réveille toutes les 15 minutes environ et t'envoie la notification à l'heure choisie. C'est gratuit pour un dépôt public. Il note chaque envoi sur une branche technique `rappel-etat` : ne la supprime pas.

- **Tu changes l'heure, les jours ou le message ?** Recopie le code dans le même secret (bouton **Update**).
- **Tu changes d'iPhone ou réinstalles l'app ?** Refais les étapes 1 à 3.
- Si GitHub t'envoie un e-mail disant que le workflow a été désactivé, ouvre l'onglet **Actions** et clique sur **Enable workflow**.
- Le code contient l'adresse de notification de ton appareil : ne le partage pas. Il ne donne accès à aucun rêve.

## 4. Synchroniser l'iPhone et l'iPad (facultatif, environ 5 minutes)

Les rêves sont **chiffrés sur l'appareil** (AES-256, clé tirée de ta phrase secrète) avant d'être envoyés dans **un dépôt GitHub privé à toi**. Sans la phrase secrète, personne ne peut les lire, GitHub compris. Chaque appareil fusionne ce qu'il a avec le dépôt : le plus récent gagne, les suppressions suivent aussi. Ça marche aussi hors connexion : la synchro se fait dès que le réseau revient.

1. Sur GitHub, crée un **nouveau dépôt privé** (par exemple `mes-reves`), avec **Private** et **Add a README file** cochés. Ce n'est **pas** le dépôt de l'app.
2. Crée un **jeton** : Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token. *Repository access* : Only select repositories → ton dépôt privé. *Repository permissions* : **Contents → Read and write**. Durée la plus longue possible.
3. Dans l'app : **⚙️ Paramètres → Synchronisation**. Remplis dépôt (`pseudo/mes-reves`), jeton et phrase secrète, puis **Activer**.
4. Sur l'autre appareil : sur le premier, **Copier le code de synchronisation**, envoie-le-toi, puis sur le second **Synchronisation → J'ai un code**.

- La synchro se lance à l'ouverture, après chaque rêve enregistré, et toutes les minutes tant que l'app est ouverte.
- Si le jeton expire, l'app te le dit (pastille sur ⚙️) : crée-en un nouveau et colle-le dans l'écran Synchronisation.
- Phrase secrète oubliée = rêves du dépôt illisibles. Garde quand même une **sauvegarde** de temps en temps.
- Le code de synchronisation contient ton jeton et ta phrase secrète : ne le partage pas.

## Sauvegardes : à lire !

Sans synchronisation, tes rêves sont enregistrés **uniquement sur l'appareil**, dans l'app installée. Rien n'est envoyé sur Internet, et rien n'est mis sur le dépôt de l'app.

- Fais régulièrement **☁️ → Sauvegarder maintenant**, puis choisis *Enregistrer dans Fichiers → iCloud Drive*. L'app te le rappelle (chaque semaine ou chaque mois, au choix).
- Pour passer de l'iPhone à l'iPad sans synchro : sauvegarde d'un côté, **Restaurer** de l'autre.
- Si tu supprimes l'icône de l'app, les rêves stockés dedans sont effacés aussi. Garde donc toujours une sauvegarde récente.

## Mettre à jour le code

Après une modification, change le numéro dans `sw.js` (`CACHE = 'carnet-reves-v3'` → `v4`…). Les appareils chargeront la nouvelle version à la prochaine ouverture (parfois la suivante).

## Structure

```
index.html            la page de l'app
css/app.css           le style
js/app.js             toute la logique
js/pdf.js             la fabrication du carnet PDF
sw.js                 hors ligne + notifications
fonts/                les 5 écritures (licence SIL Open Font License)
vendor/               pdf-lib et fontkit (licence MIT), utilisés pour le PDF
scripts/rappel.mjs    le script du robot de rappel
.github/workflows/    le robot de rappel (GitHub Actions)
```
